/**
 * DB 文本检测的后处理（PP-OCR 的 DBPostProcess 的轴对齐简化版）。
 * 手机截图里的文字都是横排、不旋转，所以用外接矩形代替最小外接旋转矩形。
 * 纯函数，不依赖浏览器，方便单元测试。
 */
export interface DetBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  score: number;
}

export interface DbOptions {
  thresh: number;
  boxThresh: number;
  unclipRatio: number;
  minSize: number;
}

export const DB_DEFAULTS: DbOptions = { thresh: 0.3, boxThresh: 0.5, unclipRatio: 1.6, minSize: 3 };

/**
 * @param prob 概率图，长度 w*h
 * @returns 检测框，坐标是概率图上的像素
 */
export function dbBoxes(prob: Float32Array, w: number, h: number, opt: DbOptions = DB_DEFAULTS): DetBox[] {
  // 1. 二值化 + 2x2 膨胀（和 Paddle 的 use_dilation 一致）
  const bin = new Uint8Array(w * h);
  for (let i = 0; i < prob.length; i++) if (prob[i] > opt.thresh) bin[i] = 1;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (bin[i] || (x > 0 && bin[i - 1]) || (y > 0 && bin[i - w]) || (x > 0 && y > 0 && bin[i - w - 1])) mask[i] = 1;
    }
  }
  // 2. 8 连通域
  const label = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  const out: DetBox[] = [];
  let next = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start]) continue;
    next++;
    let sp = 0;
    stack[sp++] = start;
    label[start] = next;
    let minX = w, minY = h, maxX = 0, maxY = 0;
    while (sp) {
      const i = stack[--sp];
      const x = i % w;
      const y = (i - x) / w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const j = ny * w + nx;
          if (mask[j] && !label[j]) {
            label[j] = next;
            stack[sp++] = j;
          }
        }
      }
    }
    const bw = maxX - minX;
    const bh = maxY - minY;
    if (Math.min(bw, bh) < opt.minSize) continue;
    // 3. 框内平均概率（fast 模式）
    let sum = 0;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) sum += prob[y * w + x];
    const score = sum / ((bw + 1) * (bh + 1));
    if (score < opt.boxThresh) continue;
    // 4. unclip：矩形向外扩 d = 面积 * ratio / 周长
    const d = (bw * bh * opt.unclipRatio) / (2 * (bw + bh));
    const x0 = Math.max(0, minX - d);
    const y0 = Math.max(0, minY - d);
    const x1 = Math.min(w, maxX + d);
    const y1 = Math.min(h, maxY + d);
    if (Math.min(x1 - x0, y1 - y0) < opt.minSize + 2) continue;
    out.push({ x0, y0, x1, y1, score });
  }
  return out;
}
