/**
 * CTC 贪心解码。logits 形状 [T, C]，第 0 类是 blank。
 * chars[i] 对应类别 i+1；最后一类是空格。
 */
export function ctcDecode(data: Float32Array, offset: number, T: number, C: number, chars: string[]): { text: string; score: number } {
  let text = '';
  let sum = 0;
  let n = 0;
  let prev = -1;
  for (let t = 0; t < T; t++) {
    const base = offset + t * C;
    let best = 0;
    let bestV = data[base];
    for (let c = 1; c < C; c++) {
      const v = data[base + c];
      if (v > bestV) {
        bestV = v;
        best = c;
      }
    }
    if (best !== 0 && best !== prev) {
      text += best - 1 < chars.length ? chars[best - 1] : ' ';
      sum += bestV;
      n++;
    }
    prev = best;
  }
  return { text, score: n ? sum / n : 0 };
}
