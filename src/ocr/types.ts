/** 一个识别出来的文字框（坐标是原图像素，左上角为原点，轴对齐） */
export interface OcrBox {
  text: string;
  /** 识别置信度 0~1 */
  score: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 截图的颜色统计，用来辅助判断平台（美团黄、点评橙红、抖省省粉、抖音黑） */
export interface ColorHints {
  yellow: number;
  orange: number;
  pink: number;
  /** 高饱和像素占比 */
  saturated: number;
}

export interface OcrPage {
  width: number;
  height: number;
  boxes: OcrBox[];
  colors: ColorHints;
  /** 识别耗时（毫秒） */
  ms: number;
  /** 其中检测阶段（含首次加载模型）耗时 */
  detMs?: number;
}

export type OcrProgress = { stage: 'load' | 'detect' | 'recognize'; done: number; total: number };
