import type { Deal, MenuDish, Platform, Store } from '../types';
import { normalizeName } from '../engine/compare';
import { ocrImage } from '../ocr/client';
import { parseOcrPage } from '../ocr/parse';
import type { OcrProgress } from '../ocr/types';

export const MAX_FILES = 9;

/** 单张截图的识别结果（浏览器本地 OCR + 规则解析产生） */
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
/* 在浏览器里本地识别（PP-OCRv6 + 规则解析），截图不出浏览器            */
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
        // 人数没认出来（0）时不拿人数做区分，只看菜品是否一致
        (s) => (s.servings === r.deal!.servingsMin || !s.servings || !r.deal!.servingsMin) && jaccard(s.dishes, dishes) >= 0.6,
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
