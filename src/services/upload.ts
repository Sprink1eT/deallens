import type { Deal, MenuDish, Platform, Store } from '../types';
import { normalizeName } from '../engine/compare';
import { ocrImage } from '../ocr/client';
import { parseOcrPage } from '../ocr/parse';
import type { OcrProgress } from '../ocr/types';

export const API_BASE: string = import.meta.env.VITE_API_BASE ?? '/functions/v1/app';
export const MAX_FILES = 9;

/** 识图接口返回的单张截图结果（与 functions/analyze.ts 的 ScreenshotResult 一致） */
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
  /** 识别进度（给界面显示） */
  progress?: string;
  result?: ScreenshotResult;
  /** 本地识别时，解析层给出的需要用户核对的地方 */
  warnings?: string[];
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
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片读不出来'));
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
/* 默认：在浏览器里本地识别（PP-OCRv6 + 规则解析），截图不出浏览器        */
/* ------------------------------------------------------------------ */

function progressText(p: OcrProgress): string {
  if (p.stage === 'load') return `首次加载识别模型 ${Math.round((p.done / p.total) * 100)}%`;
  if (p.stage === 'detect') return `找文字 ${p.done + 1}/${p.total}`;
  return `认字 ${Math.min(p.done + 8, p.total)}/${p.total}`;
}

export async function analyzeFileLocal(
  file: File,
  onProgress?: (text: string) => void,
): Promise<{ result: ScreenshotResult; warnings: string[] }> {
  const page = await ocrImage(file, (p) => onProgress?.(progressText(p)));
  const { warnings, platformGuessed: _guessed, ...result } = parseOcrPage(page, file.name);
  void _guessed;
  return { result, warnings };
}

/* ------------------------------------------------------------------ */
/* 备用：服务端多模态大模型识别（需要 API Key，作为以后的增强选项保留）  */
/* ------------------------------------------------------------------ */

export async function analyzeFileCloud(file: File): Promise<ScreenshotResult> {
  const segments = await sliceScreenshot(file);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ segments, fileName: file.name }),
    });
  } catch {
    throw new Error('连不上识图服务，检查一下网络。');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) throw new Error(data?.message || `识图失败（${res.status}）`);
  return data.result as ScreenshotResult;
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
