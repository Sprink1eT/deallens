// 开发用：选一张截图，看本地 OCR 的原始结果和解析结果。Playwright 端到端测试也用它。
import { ocrImage } from './client';
import { parseOcrPage } from './parse';

const log = document.getElementById('log')!;

async function run(blob: Blob, name: string) {
  log.textContent = '识别中…';
  const page = await ocrImage(blob, (p) => (log.textContent = `${p.stage} ${p.done}/${p.total}`));
  const parsed = parseOcrPage(page, name);
  log.textContent = JSON.stringify({ ms: page.ms, colors: page.colors, parsed, boxes: page.boxes }, null, 1);
  return { page, parsed };
}

document.getElementById('file')!.addEventListener('change', (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f) void run(f, f.name);
});

(window as unknown as { runOcr: (url: string, name: string) => Promise<unknown> }).runOcr = async (url, name) => {
  const blob = await (await fetch(url)).blob();
  return run(blob, name);
};
