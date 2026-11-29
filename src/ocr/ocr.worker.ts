/// <reference lib="webworker" />
/**
 * 浏览器内的 OCR：PP-OCRv6 small（检测 + 识别），onnxruntime-web（WASM）。
 * 整个过程在用户的浏览器里完成，截图不会上传到任何服务器。
 */
import * as ort from 'onnxruntime-web/wasm';
import { ctcDecode } from './ctc';
import { dbBoxes } from './dbpost';
import type { ColorHints, OcrBox, OcrPage, OcrProgress } from './types';

declare const self: DedicatedWorkerGlobalScope;

/** 识别前把截图缩到这个宽度以内（手机截图文字够大，缩小能明显提速） */
const MAX_WIDTH = 1080;
/** 长截图按这个高度切块做检测，块之间重叠一点，防止一行字被切断 */
const TILE_H = 1280;
const OVERLAP = 160;
const REC_H = 48;
const REC_BATCH = 8;

let base = '/';
let ready: Promise<{ det: ort.InferenceSession; rec: ort.InferenceSession; chars: string[] }> | null = null;

function post(msg: unknown) {
  self.postMessage(msg);
}

/** 模型存进 Cache Storage，第二次打开不用再下载（HTTP 缓存可能被平台的响应头关掉） */
const MODEL_CACHE = 'deallens-models-ppocrv6';

async function fetchWithProgress(url: string, onBytes: (n: number) => void): Promise<Uint8Array> {
  let cache: Cache | null = null;
  try {
    cache = 'caches' in self ? await caches.open(MODEL_CACHE) : null;
    const hit = await cache?.match(url);
    if (hit) {
      const buf = new Uint8Array(await hit.arrayBuffer());
      onBytes(buf.length);
      return buf;
    }
  } catch {
    cache = null;
  }
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`模型下载失败（${res.status}）`);
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    total += value.length;
    onBytes(value.length);
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    buf.set(p, off);
    off += p.length;
  }
  cache?.put(url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => undefined);
  return buf;
}

function load(id: number) {
  if (ready) return ready;
  ready = (async () => {
    // 线上：多线程运行时放在 /ort/（见 vite.config.ts 的 ortRuntime）；开发时由 Vite 直接提供
    if (import.meta.env.PROD) ort.env.wasm.wasmPaths = `${base}ort/`;
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
    // 模型约 31MB，浏览器会按 HTTP 缓存，第二次打开基本秒开
    const TOTAL = 31_200_000;
    let got = 0;
    const tick = (n: number) => {
      got += n;
      post({ type: 'progress', id, progress: { stage: 'load', done: Math.min(got, TOTAL), total: TOTAL } satisfies OcrProgress });
    };
    const [detBuf, recBuf, keys] = await Promise.all([
      fetchWithProgress(`${base}models/ppocrv6_det_small.onnx`, tick),
      fetchWithProgress(`${base}models/ppocrv6_rec_small.onnx`, tick),
      fetch(`${base}models/ppocrv6_keys.txt`).then((r) => r.text()),
    ]);
    const opts: ort.InferenceSession.SessionOptions = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    const det = await ort.InferenceSession.create(detBuf, opts);
    const rec = await ort.InferenceSession.create(recBuf, opts);
    // 字典按行是字符，Windows 检出（autocrlf）会带 \r，必须剥掉，否则每个字后面多一个空格，
    // 菜单名被逐字拆开、价格只剩首位数字（“¥299” 被读成 “¥ 2 9 9”）
    return { det, rec, chars: keys.split('\n').map((s) => s.replace(/\r$/, '')) };
  })();
  ready.catch(() => (ready = null));
  return ready;
}

/** RGBA 像素 → BGR、CHW、归一化到 [-1, 1]（PP-OCR 的 mean=std=0.5） */
function toTensorData(rgba: Uint8ClampedArray, w: number, h: number, out: Float32Array, outW: number, xOffset = 0) {
  const plane = h * outW;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4;
      const d = y * outW + x + xOffset;
      out[d] = rgba[s + 2] / 127.5 - 1;
      out[plane + d] = rgba[s + 1] / 127.5 - 1;
      out[2 * plane + d] = rgba[s] / 127.5 - 1;
    }
  }
}

function colorHints(bitmap: ImageBitmap): ColorHints {
  // 只看上半部分（价格、按钮、标签都在这里），缩小到 120 宽统计
  const w = 120;
  const h = Math.max(1, Math.round((bitmap.height * w) / bitmap.width * 0.4));
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, bitmap.width, bitmap.height * 0.4, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  let yellow = 0, orange = 0, pink = 0, sat = 0;
  const n = w * h;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const s = max === 0 ? 0 : (max - min) / max;
    if (s < 0.45 || max < 0.45) continue;
    sat++;
    let hue: number;
    const d = max - min;
    if (max === r) hue = ((g - b) / d) % 6;
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
    if (hue >= 38 && hue < 62) yellow++;
    else if (hue < 30 || hue >= 350) orange++;
    else if (hue >= 315 && hue < 350) pink++;
  }
  return { yellow: yellow / n, orange: orange / n, pink: pink / n, saturated: sat / n };
}

async function recognize(id: number, blob: Blob): Promise<OcrPage> {
  const t0 = performance.now();
  const { det, rec, chars } = await load(id);
  const bitmap = await createImageBitmap(blob);
  const colors = colorHints(bitmap);
  const scale = Math.min(1, MAX_WIDTH / bitmap.width);
  const W = Math.round(bitmap.width * scale);
  const H = Math.round(bitmap.height * scale);
  const detW = Math.max(32, Math.round(W / 32) * 32);

  // ---------- 检测：切块 ----------
  const tiles: { y: number; h: number }[] = [];
  for (let y = 0; ; y += TILE_H - OVERLAP) {
    const h = Math.min(TILE_H, H - y);
    tiles.push({ y, h });
    if (y + h >= H) break;
  }
  type Raw = { x0: number; y0: number; x1: number; y1: number };
  const raws: Raw[] = [];
  for (let ti = 0; ti < tiles.length; ti++) {
    post({ type: 'progress', id, progress: { stage: 'detect', done: ti, total: tiles.length } satisfies OcrProgress });
    const { y, h } = tiles[ti];
    const detH = Math.max(32, Math.round(h / 32) * 32);
    const c = new OffscreenCanvas(detW, detH);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(bitmap, 0, y / scale, bitmap.width, h / scale, 0, 0, detW, detH);
    const data = new Float32Array(3 * detW * detH);
    toTensorData(ctx.getImageData(0, 0, detW, detH).data, detW, detH, data, detW);
    const feeds = { [det.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, detH, detW]) };
    const outT = (await det.run(feeds))[det.outputNames[0]];
    const boxes = dbBoxes(outT.data as Float32Array, detW, detH);
    outT.dispose?.();
    // 块与块重叠的部分只保留中心落在“本块负责区域”里的框
    const keepTop = ti === 0 ? -Infinity : y + OVERLAP / 2;
    const keepBottom = ti === tiles.length - 1 ? Infinity : y + h - OVERLAP / 2;
    const sx = W / detW, sy = h / detH;
    for (const b of boxes) {
      const r = { x0: b.x0 * sx, x1: b.x1 * sx, y0: y + b.y0 * sy, y1: y + b.y1 * sy };
      const cy = (r.y0 + r.y1) / 2;
      if (cy >= keepTop && cy < keepBottom) raws.push(r);
    }
  }

  const tDet = performance.now();
  // ---------- 识别：按宽高比分批 ----------
  const items = raws
    .map((r) => {
      // 回到原图坐标裁剪，清晰度更好
      const ox0 = r.x0 / scale, oy0 = r.y0 / scale, ox1 = r.x1 / scale, oy1 = r.y1 / scale;
      return { ox0, oy0, ox1, oy1, ratio: (ox1 - ox0) / Math.max(1, oy1 - oy0) };
    })
    .filter((r) => r.ox1 - r.ox0 >= 4 && r.oy1 - r.oy0 >= 4)
    .sort((a, b) => a.ratio - b.ratio);
  const result: OcrBox[] = [];
  for (let i = 0; i < items.length; i += REC_BATCH) {
    post({ type: 'progress', id, progress: { stage: 'recognize', done: i, total: items.length } satisfies OcrProgress });
    const batch = items.slice(i, i + REC_BATCH);
    const maxRatio = Math.max(320 / REC_H, ...batch.map((b) => b.ratio));
    const recW = Math.ceil(REC_H * maxRatio);
    const plane = REC_H * recW;
    const data = new Float32Array(batch.length * 3 * plane); // 右侧补 0（归一化后的 0）
    const tmp = new Float32Array(3 * plane);
    for (let k = 0; k < batch.length; k++) {
      const b = batch[k];
      const w = Math.min(recW, Math.ceil(REC_H * b.ratio));
      const c = new OffscreenCanvas(w, REC_H);
      const ctx = c.getContext('2d')!;
      ctx.drawImage(bitmap, b.ox0, b.oy0, b.ox1 - b.ox0, b.oy1 - b.oy0, 0, 0, w, REC_H);
      tmp.fill(0);
      toTensorData(ctx.getImageData(0, 0, w, REC_H).data, w, REC_H, tmp, recW);
      data.set(tmp, k * 3 * plane);
    }
    const feeds = { [rec.inputNames[0]]: new ort.Tensor('float32', data, [batch.length, 3, REC_H, recW]) };
    const outT = (await rec.run(feeds))[rec.outputNames[0]];
    const [, T, C] = outT.dims as number[];
    const arr = outT.data as Float32Array;
    for (let k = 0; k < batch.length; k++) {
      const { text, score } = ctcDecode(arr, k * T * C, T, C, chars);
      const b = batch[k];
      if (text.trim() && score >= 0.5) {
        result.push({ text: text.trim(), score, x0: Math.round(b.ox0), y0: Math.round(b.oy0), x1: Math.round(b.ox1), y1: Math.round(b.oy1) });
      }
    }
    outT.dispose?.();
  }
  result.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
  const page: OcrPage = { width: bitmap.width, height: bitmap.height, boxes: result, colors, ms: Math.round(performance.now() - t0), detMs: Math.round(tDet - t0) };
  bitmap.close();
  return page;
}

self.onmessage = async (e: MessageEvent) => {
  const msg = e.data as { type: 'ocr'; id: number; blob: Blob; base: string } | { type: 'warmup'; id: number; base: string };
  base = msg.base || '/';
  try {
    if (msg.type === 'warmup') {
      await load(msg.id);
      post({ type: 'ready', id: msg.id });
      return;
    }
    const page = await recognize(msg.id, msg.blob);
    post({ type: 'result', id: msg.id, page });
  } catch (err) {
    post({ type: 'error', id: msg.id, message: err instanceof Error ? err.message : String(err) });
  }
};
