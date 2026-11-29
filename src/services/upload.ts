import type { Deal, MenuDish, Platform, Store } from '../types';
import { normalizeName } from '../engine/compare';
import { parseOcrResult } from '../engine/parseOcr';
import { createWorker, type Worker } from 'tesseract.js';

export const MAX_FILES = 9;

/** 单张截图的识别结果（由本地 OCR + 规则解析产生） */
export interface ScreenshotResult {
  kind: 'deal' | 'menu' | 'store' | 'other';
  platform: Platform | 'miniapp' | null;
  storeName: string | null;
  deal: Omit<Deal, 'id' | 'platform' | 'setKey'> | null;
  menu: MenuDish[];
  estimates: { name: string; price: number }[];
}

export interface UploadItem {
  id: string;
  file: File;
  preview: string;
  status: 'waiting' | 'reading' | 'done' | 'failed';
  message?: string;
  result?: ScreenshotResult;
  /** 用户手动改过的平台 */
  platformOverride?: Platform;
}

/* ------------------------------------------------------------------ */
/* 长截图切片：宽 900，每段最高 1500，最多 6 段                          */
/* ------------------------------------------------------------------ */

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读不出来')); };
    img.src = url;
  });
}

export async function sliceScreenshot(file: File): Promise<string[]> {
  const img = await loadImage(file);
  const maxSegments = 6;
  const segH = 1500;
  let width = Math.min(900, img.naturalWidth);
  let scale = width / img.naturalWidth;
  if ((img.naturalHeight * scale) / segH > maxSegments) {
    scale = (segH * maxSegments) / img.naturalHeight;
    width = Math.round(img.naturalWidth * scale);
  }
  const totalH = Math.round(img.naturalHeight * scale);
  const out: string[] = [];
  for (let y = 0; y < totalH; y += segH) {
    const h = Math.min(segH, totalH - y);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, h);
    ctx.drawImage(img, 0, y / scale, img.naturalWidth, h / scale, 0, 0, width, h);
    out.push(canvas.toDataURL('image/jpeg', 0.8));
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 本地 OCR：worker 只创建一次并复用，语言包从 public/tessdata 加载    */
/* ------------------------------------------------------------------ */

let ocrWorkerPromise: Promise<Worker> | null = null;

function getOcrWorker(): Promise<Worker> {
  if (!ocrWorkerPromise) {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    ocrWorkerPromise = createWorker('chi_sim', 1, {
      langPath: `${base}/tessdata`,
      workerPath: `${base}/tessdata/worker.min.js`,
      corePath: `${base}/tessdata/core`,
      workerBlobURL: false,
      gzip: true,
      logger: () => {},
    }).catch((err) => {
      ocrWorkerPromise = null; // 失败后允许重试
      throw err;
    });
  }
  return ocrWorkerPromise;
}

export async function analyzeFile(file: File, onProgress?: (msg: string) => void): Promise<ScreenshotResult> {
  try {
    onProgress?.('正在加载本地识别引擎…');
    const worker = await getOcrWorker();
    const segments = await sliceScreenshot(file);
    const parts: string[] = [];
    for (let i = 0; i < segments.length; i++) {
      onProgress?.(segments.length > 1 ? `正在认字 ${i + 1}/${segments.length}…` : '正在认字…');
      const { data } = await worker.recognize(segments[i]);
      if (data.text.trim()) parts.push(data.text);
    }
    return parseOcrResult(parts.join('\n'), file.name);
  } catch (err) {
    throw new Error(err instanceof Error ? `本地识别失败：${err.message}` : '本地识别失败');
  }
}

/** 最多同时识别 3 张 */
export async function runWithLimit<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  const queue = [...items];
  const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) await worker(queue.shift()!);
  });
  await Promise.all(runners);
}

/* ------------------------------------------------------------------ */
/* 把多张截图合并成一家店                                              */
/* ------------------------------------------------------------------ */

function dishSet(deal: Omit<Deal, 'id' | 'platform' | 'setKey'>): Set<string> {
  const s = new Set<string>();
  deal.groups.forEach((g) => g.options.forEach((o) => s.add(normalizeName(o.name))));
  return s;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  let inter = 0;
  a.forEach((x) => b.has(x) && inter++);
  const union = a.size + b.size - inter;
  return union ? inter / union : 0;
}

export function buildStoreFromUploads(items: UploadItem[]): Store {
  const done = items.filter((i) => i.status === 'done' && i.result);
  const menu: MenuDish[] = [];
  const seenDish = new Set<string>();
  const estimates: Record<string, number> = {};
  const deals: Deal[] = [];
  const setSignatures: { key: string; dishes: Set<string>; servings: number }[] = [];
  let storeName = '';

  for (const item of done) {
    const r = item.result!;
    if (!storeName && r.storeName) storeName = r.storeName;
    r.menu.forEach((m) => {
      const n = normalizeName(m.name);
      if (!seenDish.has(n)) {
        seenDish.add(n);
        menu.push(m);
      }
    });
    r.estimates.forEach((e) => (estimates[e.name] = e.price));

    if (r.kind === 'deal' && r.deal) {
      const platform: Platform =
        item.platformOverride ?? (r.platform && r.platform !== 'miniapp' ? r.platform : 'meituan');
      const dishes = dishSet(r.deal);
      let match = setSignatures.find(
        (s) => s.servings === r.deal!.servingsMin && jaccard(s.dishes, dishes) >= 0.6,
      );
      if (!match) {
        match = { key: `set-${setSignatures.length + 1}`, dishes, servings: r.deal.servingsMin };
        setSignatures.push(match);
      }
      deals.push({ ...r.deal, id: `up-${item.id}`, platform, setKey: match.key });
    }
  }

  return {
    id: 'upload',
    name: storeName || '你上传的店',
    area: '来自你的截图',
    menu,
    deals,
    vouchers: [],
    estimates,
  };
}
