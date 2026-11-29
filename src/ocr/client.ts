import type { OcrPage, OcrProgress } from './types';

type Pending = { resolve: (p: OcrPage) => void; reject: (e: Error) => void; onProgress?: (p: OcrProgress) => void };

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, Pending>();
let queue: Promise<unknown> = Promise.resolve();

/* ---------------- 模型加载状态（给界面显示进度条） ---------------- */

export type ModelState =
  | { status: 'idle' }
  | { status: 'loading'; done: number; total: number }
  | { status: 'ready' }
  | { status: 'error'; message: string };

let modelState: ModelState = { status: 'idle' };
const listeners = new Set<(s: ModelState) => void>();

function setModelState(s: ModelState) {
  modelState = s;
  listeners.forEach((l) => l(s));
}

export function getModelState(): ModelState {
  return modelState;
}

export function subscribeModelState(l: (s: ModelState) => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** 识别模型的大致体积（检测 + 识别），用于提示 */
export const MODEL_MB = 31;

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./ocr.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent) => {
    const m = e.data as { type: string; id: number; page?: OcrPage; message?: string; progress?: OcrProgress };
    const p = pending.get(m.id);
    if (!p) return;
    if (m.type === 'progress' && m.progress?.stage === 'load' && modelState.status !== 'ready')
      setModelState({ status: 'loading', done: m.progress.done, total: m.progress.total });
    if (m.type === 'progress' && m.progress?.stage !== 'load' && modelState.status !== 'ready') setModelState({ status: 'ready' });
    if (m.type === 'progress' && m.progress) p.onProgress?.(m.progress);
    else if (m.type === 'result' && m.page) {
      pending.delete(m.id);
      p.resolve(m.page);
    } else if (m.type === 'ready') {
      pending.delete(m.id);
      setModelState({ status: 'ready' });
      p.resolve({ width: 0, height: 0, boxes: [], colors: { yellow: 0, orange: 0, pink: 0, saturated: 0 }, ms: 0 });
    } else if (m.type === 'error') {
      pending.delete(m.id);
      if (modelState.status !== 'ready') setModelState({ status: 'error', message: m.message || '模型加载失败' });
      p.reject(new Error(m.message || '识别失败'));
    }
  };
  worker.onerror = (e) => {
    if (modelState.status !== 'ready') setModelState({ status: 'error', message: e.message || '识别引擎出错了' });
    pending.forEach((p) => p.reject(new Error(e.message || '识别引擎出错了')));
    pending.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}

const BASE = import.meta.env.BASE_URL || '/';

/** 提前下载模型（用户点开上传区时调用，减少等待） */
export function warmupOcr(onProgress?: (p: OcrProgress) => void): Promise<unknown> {
  if (modelState.status === 'ready') return Promise.resolve();
  if (modelState.status !== 'loading') setModelState({ status: 'loading', done: 0, total: 1 });
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    getWorker().postMessage({ type: 'warmup', id, base: BASE });
  });
}

/** 本地识别一张截图。多张截图会排队，一张一张来（单个 Worker，内存更省）。 */
export function ocrImage(blob: Blob, onProgress?: (p: OcrProgress) => void): Promise<OcrPage> {
  const run = () =>
    new Promise<OcrPage>((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject, onProgress });
      getWorker().postMessage({ type: 'ocr', id, blob, base: BASE });
    });
  const p = queue.then(run, run);
  queue = p.catch(() => undefined);
  return p;
}
