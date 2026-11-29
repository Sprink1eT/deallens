/**
 * 把本地 OCR 认出来的文字框，解析成和原来大模型一样的 ScreenshotResult。
 *
 * 思路：
 * 1. 版面重建：按纵向位置把文字框聚成“行”，行内从左到右排；
 * 2. 判类型：团购详情页 / 小程序菜单 / 店铺首页，靠关键词打分；
 * 3. 判平台：抖省省 / 抖音 / 点评 / 美团，靠关键词（美团和点评是同一套页面，分不出时给出提示让用户改）；
 * 4. 团购页：字号最大的价格是到手价，“零售价 / 门市价”下面的数字是原价，
 *    “团购详情”到“购买须知”之间按“分组标题 + 菜品行（数量、标价）”解析；
 * 5. 菜单页：每个“¥价格/单位”往上找左对齐的菜名；
 * 6. 自检：原价 − 各项优惠 ≈ 到手价、分组非空等，不满足就写进 warnings，界面上提醒用户核对。
 *
 * 纯函数，不依赖浏览器，单元测试用真实截图的 OCR 结果做夹具。
 */
import type { ScreenshotResult } from '../services/upload';
import type { OcrBox, OcrPage } from './types';

type Platform = 'meituan' | 'dianping' | 'douyin' | 'doushengsheng';

export interface ParsedScreenshot extends ScreenshotResult {
  /** 需要用户核对的地方（中文短句） */
  warnings: string[];
  /** 平台是不是猜的（美团 / 点评分不出来时为 true） */
  platformGuessed: boolean;
}

/* ------------------------------------------------------------------ */
/* 文本工具                                                            */
/* ------------------------------------------------------------------ */

/** 截图里偶尔混着繁体字（招牌、图片里的字），统一成简体，方便和菜单对上 */
const TRAD: Record<string, string> = {
  鴨: '鸭', 魯: '鲁', 黃: '黄', 鍋: '锅', 燒: '烧', 雞: '鸡', 魚: '鱼', 蝦: '虾', 麵: '面', 飯: '饭', 湯: '汤',
  餃: '饺', 膩: '腻', 奧: '奥', 滷: '卤', 醬: '酱', 豬: '猪', 牛: '牛', 羊: '羊', 涼: '凉', 熱: '热', 點: '点',
  貝: '贝', 鮮: '鲜', 蔥: '葱', 蘿: '萝', 蔔: '卜', 漢: '汉', 團: '团', 購: '购', 價: '价', 優: '优', 惠: '惠',
  滿: '满', 減: '减', 圓: '圆', 歡: '欢', 聚: '聚', 宴: '宴', 檔: '档', 爐: '炉', 頭: '头', 腸: '肠', 塊: '块',
};
const TRAD_RE = new RegExp(`[${Object.keys(TRAD).join('')}]`, 'g');

export function cleanText(s: string): string {
  return s
    .replace(TRAD_RE, (c) => TRAD[c])
    .replace(/￥/g, '¥')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/[：]/g, ':')
    .replace(/\s+/g, ' ')
    .trim();
}

const UNITS = '份|位|个|盒|包|例|只|扎|瓶|杯|碗|串|斤|两|根|块|张|套|屉|壶|罐|盘|条|人|锅|听|支|片|对|道|打|桶|碟';

/** 把 “7.9折” 这类折扣去掉，防止和价格粘在一起（“¥186.047.9折” → “¥186.04”） */
function stripDiscount(s: string): string {
  return s.replace(/\d(?:\.\d)?\s*折/g, ' ');
}

export interface PriceToken {
  value: number;
  index: number;
  unit?: string;
  isFrom: boolean;
}

/** 文本里所有带 ¥ 的价格。OCR 偶尔把 0 认成 Q / O。 */
export function findPrices(text: string): PriceToken[] {
  const s = stripDiscount(cleanText(text))
    .replace(/¥\s*[QOo](?![\d])/g, '¥0')
    // 菜单里的“¥39/份”常被认成“¥391份”：斜杠认成了 1
    .replace(new RegExp(`(¥\\s*\\d+)1(?=(?:大|小|中)?(?:${UNITS}))`, 'g'), '$1/');
  const re = new RegExp(`¥\\s*(\\d+(?:\\.\\d{1,2})?)\\s*(起)?\\s*(?:/?\\s*(?:大|小|中)?(${UNITS}))?`, 'g');
  const out: PriceToken[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) out.push({ value: Number(m[1]), index: m.index, unit: m[3], isFrom: !!m[2] });
  return out;
}

const QTY_RE = new RegExp(`[(]?\\s*(\\d+)\\s*(${UNITS})\\s*[)]?`);

/** “(1 份)” “2份” “(6个)” → { qty, unit } */
export function findQty(text: string): { qty: number; unit: string } | null {
  const m = cleanText(text).match(QTY_RE);
  return m ? { qty: Number(m[1]), unit: m[2] } : null;
}

const TAG_RES = [
  /推荐菜\s*TOP\s*\.?\s*\d*/gi,
  /TOP\s*\.?\s*\d+/gi,
  /招牌菜/g,
  /人气菜?/g,
  /新品/g,
  /必点菜/g,
  /店长推荐/g,
  /热销/g,
];

/** 菜名清洗：去掉圆点、箭头和“招牌菜 / 推荐菜TOP.1”这类标签 */
export function cleanDishName(raw: string): string {
  let s = cleanText(raw);
  s = s.replace(/^[。.·•・*\-—\s]+/, '');
  const arrow = s.indexOf('>');
  if (arrow > 0) s = s.slice(0, arrow);
  for (const re of TAG_RES) s = s.replace(re, '');
  return s.replace(/^[。.·•・\s\d]+/, '').replace(/[>\s]+$/, '').trim();
}

const CN_NUM: Record<string, number> = { 单: 1, 一: 1, 双: 2, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };

/** “双人餐” “4人餐” “8-10人” → [min, max] */
export function parseServings(text: string): [number, number] | null {
  const s = cleanText(text);
  let m = s.match(/(\d{1,2})\s*[-~至到]\s*(\d{1,2})\s*人/);
  if (m) return [Number(m[1]), Number(m[2])];
  m = s.match(/(\d{1,2})\s*人(?!均)/);
  if (m) return [Number(m[1]), Number(m[1])];
  m = s.match(/([单一双两二三四五六七八九十])\s*人(?!均)/);
  if (m) return [CN_NUM[m[1]], CN_NUM[m[1]]];
  return null;
}

/* ------------------------------------------------------------------ */
/* 版面：去重、成行                                                     */
/* ------------------------------------------------------------------ */

export interface Row {
  y: number;
  h: number;
  boxes: OcrBox[];
  text: string;
}

const hOf = (b: OcrBox) => b.y1 - b.y0;

/** 去掉重叠且文字相同的重复框（长截图分块时可能出现） */
export function dedupeBoxes(boxes: OcrBox[]): OcrBox[] {
  const out: OcrBox[] = [];
  for (const b of [...boxes].sort((a, c) => c.score - a.score)) {
    const dup = out.some((o) => {
      const ix = Math.min(o.x1, b.x1) - Math.max(o.x0, b.x0);
      const iy = Math.min(o.y1, b.y1) - Math.max(o.y0, b.y0);
      if (ix <= 0 || iy <= 0) return false;
      const inter = ix * iy;
      const ao = (o.x1 - o.x0) * (o.y1 - o.y0);
      const ab = (b.x1 - b.x0) * (b.y1 - b.y0);
      if (inter / (ao + ab - inter) > 0.5) return true;
      // 小框几乎被大框包住、而且字也差不多，才算重复（防止把“¥191”旁边误认的小字当成重复）
      const [short, long] = o.text.length <= b.text.length ? [o.text, b.text] : [b.text, o.text];
      const same = [...short].filter((ch) => long.includes(ch)).length >= short.length * 0.7;
      return same && inter / Math.min(ao, ab) > 0.8;
    });
    if (!dup) out.push(b);
  }
  return out;
}

export function groupRows(boxes: OcrBox[]): Row[] {
  const sorted = [...boxes].sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  const rows: Row[] = [];
  for (const b of sorted) {
    const cy = (b.y0 + b.y1) / 2;
    const last = rows[rows.length - 1];
    if (last && Math.abs(cy - last.y) < Math.min(hOf(b), last.h) * 0.55) {
      last.boxes.push(b);
      last.h = Math.max(last.h, hOf(b));
    } else {
      rows.push({ y: cy, h: hOf(b), boxes: [b], text: '' });
    }
  }
  for (const r of rows) {
    r.boxes.sort((a, b) => a.x0 - b.x0);
    r.text = r.boxes.map((b) => cleanText(b.text)).join(' ');
  }
  return rows;
}

/* ------------------------------------------------------------------ */
/* 类型 / 平台                                                          */
/* ------------------------------------------------------------------ */

const DEAL_WORDS = ['团购详情', '套餐内容', '购买须知', '零售价', '门市价', '团购优惠', '使用规则', '每桌限用', '随时退'];
const STORE_WORDS = ['推荐菜', '到店套餐', '代金券', '评价(', '抢购', '营业中', '必吃榜', '查看全部'];

function menuPriceCount(rows: Row[]): number {
  return rows.reduce((n, r) => n + r.boxes.filter((b) => findPrices(b.text).some((p) => p.unit)).length, 0);
}

export function detectKind(rows: Row[]): ScreenshotResult['kind'] {
  const all = rows.map((r) => r.text).join('\n');
  const dealScore = DEAL_WORDS.filter((w) => all.includes(w)).length;
  const storeScore = STORE_WORDS.filter((w) => all.includes(w)).length + (all.match(/抢购/g)?.length ?? 0);
  const itemRows = rows.filter((r) => r.boxes.some((b) => findQty(b.text) && b.x0 > 0)).length;
  const menuPrices = menuPriceCount(rows);
  if (all.includes('团购详情') || (dealScore >= 3 && itemRows >= 3)) return 'deal';
  if (menuPrices >= 3 && dealScore <= 1) return 'menu';
  if (storeScore >= 3) return 'store';
  if (dealScore >= 2 && itemRows >= 2) return 'deal';
  if (menuPrices >= 2) return 'menu';
  // 卡片式菜单（喜茶这类）：价格单独一行、不带“/份”，数量够多也算菜单
  const barePrices = rows.reduce((n, r) => n + r.boxes.filter((b) => /^[¥￥]\s*\d+(\.\d+)?$/.test(cleanText(b.text))).length, 0);
  return barePrices >= 4 && dealScore <= 1 ? 'menu' : 'other';
}

const FILE_HINTS: [RegExp, Platform][] = [
  [/抖省省|doushengsheng/i, 'doushengsheng'],
  [/抖音|douyin/i, 'douyin'],
  [/点评|dianping/i, 'dianping'],
  [/美团|meituan/i, 'meituan'],
];

export function detectPlatform(rows: Row[], page: Pick<OcrPage, 'colors'>, fileName = ''): { platform: Platform | null; guessed: boolean } {
  const all = rows.map((r) => r.text).join('\n');
  if (/抖省省/.test(all)) return { platform: 'doushengsheng', guessed: false };
  if (/平台补贴/.test(all) && /券减/.test(all)) return { platform: 'doushengsheng', guessed: false };
  if (/全网低价|抖音/.test(all)) return { platform: 'douyin', guessed: false };
  if (/大众点评|必吃榜|点评/.test(all)) return { platform: 'dianping', guessed: false };
  // 美团页的店铺卡片有“4.6分”“98%好评”，点评页通常没有
  if (/\d\.\d\s*分|\d+%好评|条评价/.test(all)) return { platform: 'meituan', guessed: false };
  // 点评页底部的店铺卡片是“4.8 ¥115/人”
  if (/\d\.\d\s*¥\s*\d+\s*\/\s*人/.test(all)) return { platform: 'dianping', guessed: false };
  for (const [re, p] of FILE_HINTS) if (re.test(fileName)) return { platform: p, guessed: false };
  if (/美团/.test(all)) return { platform: 'meituan', guessed: true };
  if (page.colors.pink > 0.02) return { platform: 'doushengsheng', guessed: true };
  return { platform: null, guessed: true };
}

/* ------------------------------------------------------------------ */
/* 团购详情页                                                           */
/* ------------------------------------------------------------------ */

const DETAIL_START = /团购详情|套餐内容|套餐详情/;
const DETAIL_END = /^(备注|购买须知|使用规则|适用商户|适用门店|温馨提示|商家信息|使用须知|网友评价|评价)/;
const ORIGINAL_LABEL = /零售价|门市价|原价|划线价|市场价/;

function isCjkish(s: string) {
  const cjk = s.match(/[一-鿿]/g)?.length ?? 0;
  return cjk >= 2 && cjk >= s.replace(/\s/g, '').length * 0.5;
}

interface PriceBox {
  box: OcrBox;
  value: number;
  /** 这个框里的第几个价格 */
  order: number;
  h: number;
  row: number;
}

/** 同一行里挨得很近的框拼成一段（OCR 有时把“【欢聚一堂】经典4人餐”拆成两个框） */
function mergeSegments(row: Row): OcrBox[] {
  const out: OcrBox[] = [];
  for (const b of row.boxes) {
    const last = out[out.length - 1];
    if (last && b.x0 - last.x1 < Math.min(hOf(b), hOf(last)) * 0.6 && Math.abs(hOf(b) - hOf(last)) < hOf(last) * 0.3) {
      out[out.length - 1] = { ...last, text: last.text + b.text, x1: b.x1, y0: Math.min(last.y0, b.y0), y1: Math.max(last.y1, b.y1) };
    } else out.push({ ...b });
  }
  return out;
}

function cutLabel(raw: string): string {
  const t = raw.replace(/[^一-鿿]/g, '');
  if (/平/.test(t)) return '平台优惠';
  if (/团|购/.test(t)) return '团购优惠';
  if (/券/.test(t)) return '优惠券';
  return t || '优惠';
}

function parseDeal(rows: Row[], width: number, warnings: string[]): ScreenshotResult['deal'] {
  const isItemRow = (r: Row) => {
    const right = r.boxes.filter((b) => b.x0 > width * 0.55).map((b) => b.text).join(' ');
    return !!findQty(right) && r.boxes.some((b) => b.x0 < width * 0.55);
  };
  const startIdx = rows.findIndex((r) => DETAIL_START.test(r.text));
  // 没有“团购详情”标题（抖省省）时，从第一行菜品往上一行（分组标题）算起
  let headEnd = startIdx;
  if (headEnd < 0) {
    const first = rows.findIndex(isItemRow);
    if (first < 0) {
      warnings.push('没认出套餐里的菜品');
      return null;
    }
    const prev = first > 0 ? rows[first - 1] : null;
    headEnd = prev && !findPrices(prev.text).length && cleanDishName(prev.text).length <= 14 ? first - 1 : first;
  }

  /* ---------- 价格区 ---------- */
  const prices: PriceBox[] = [];
  for (let i = 0; i < headEnd; i++) {
    for (const b of rows[i].boxes) {
      findPrices(b.text).forEach((p, order) => prices.push({ box: b, value: p.value, order, h: hOf(b), row: i }));
    }
  }
  if (!prices.length) {
    warnings.push('没找到到手价');
    return null;
  }
  // 到手价：字号最大的价格框里的第一个价格
  const pay = [...prices].sort((a, b) => b.h - a.h || a.row - b.row || a.order - b.order)[0];
  const payPrice = pay.value;

  // 原价：优先找“零售价 / 门市价”标签正下方（或同框）的价格
  let originalPrice = 0;
  let labelRow = -1;
  const used = new Set<PriceBox>([pay]);
  for (let i = 0; i < headEnd && !originalPrice; i++) {
    const label = rows[i].boxes.find((b) => ORIGINAL_LABEL.test(b.text));
    if (!label) continue;
    labelRow = i;
    const inLabel = findPrices(label.text)[0];
    if (inLabel) {
      originalPrice = inLabel.value;
      break;
    }
    const below = prices
      .filter((p) => p !== pay && p.box.y0 >= label.y0 && p.box.y0 - label.y1 < hOf(label) * 2.5)
      .filter((p) => Math.min(p.box.x1, label.x1) - Math.max(p.box.x0, label.x0) > 0)
      .sort((a, b) => a.box.y0 - b.box.y0)[0];
    if (below) {
      originalPrice = below.value;
      used.add(below);
    }
  }
  if (!originalPrice) {
    // 抖音 / 抖省省：到手价旁边划线的那个价格
    const near = prices
      .filter((p) => p !== pay && p.value > payPrice && Math.abs(p.row - pay.row) <= 1)
      .sort((a, b) => (a.box === pay.box ? -1 : 0) - (b.box === pay.box ? -1 : 0) || a.box.x0 - b.box.x0)[0];
    if (near) {
      originalPrice = near.value;
      used.add(near);
    }
  }
  if (!originalPrice) {
    originalPrice = payPrice;
    warnings.push('没找到原价（零售价），按到手价计');
  }

  /* ---------- 优惠明细 ---------- */
  const cuts: { label: string; amount: number }[] = [];
  if (labelRow >= 0) {
    // 美团 / 点评：标签一行（零售价、团购优惠、平台…），数字在下面
    const origLabel = rows[labelRow].boxes.find((b) => ORIGINAL_LABEL.test(b.text))!;
    const lh = hOf(origLabel);
    const labels = prices.length
      ? rows
          .flatMap((r) => r.boxes)
          .filter((b) => Math.abs(b.y0 - origLabel.y0) < lh && b !== origLabel && !findPrices(b.text).length && /[一-鿿]/.test(b.text))
      : [];
    for (const p of prices) {
      if (used.has(p) || p.value >= originalPrice || p.box.x0 < origLabel.x0 - lh) continue;
      const cy = (p.box.y0 + p.box.y1) / 2;
      if (cy < origLabel.y0 - lh * 0.5 || cy > origLabel.y1 + lh * 2.5) continue;
      const lab = labels.find((l) => Math.min(p.box.x1, l.x1) - Math.max(p.box.x0, l.x0) > 0);
      cuts.push({ label: lab ? cutLabel(lab.text) : '优惠券', amount: p.value });
      used.add(p);
    }
  }
  // 抖音系：“券减8”“立减10”“满300减30”
  for (let i = 0; i < headEnd; i++) {
    for (const m of rows[i].text.matchAll(/(券减|立减|直降|补贴|红包)\s*(\d+(?:\.\d{1,2})?)\s*元?/g)) {
      if (!cuts.some((c) => c.amount === Number(m[2]))) cuts.push({ label: m[1], amount: Number(m[2]) });
    }
  }
  let cutSum = cuts.reduce((s, c) => s + c.amount, 0);
  // “共省45元”：总优惠对得上时，把没写明的部分记成平台补贴
  const saved = rows
    .slice(0, headEnd)
    .map((r) => r.text.match(/共省\s*(\d+(?:\.\d{1,2})?)/))
    .find(Boolean);
  if (saved) {
    const total = Number(saved[1]);
    if (Math.abs(originalPrice - total - payPrice) <= 1 && total - cutSum > 0.5) {
      cuts.push({ label: '平台补贴', amount: Math.round((total - cutSum) * 100) / 100 });
      cutSum = total;
    }
  }
  if (cuts.length && Math.abs(originalPrice - cutSum - payPrice) > 2) {
    warnings.push(`原价 ¥${originalPrice} 减去各项优惠和到手价 ¥${payPrice} 对不上，请核对`);
  }

  /* ---------- 套餐名、人数 ---------- */
  let setName = '';
  let nameBox: OcrBox | null = null;
  let best = 0;
  const NOISE = /¥|已售|半年售|可用|评价|好评|回头客|通用|营业|km|\d分|神券|帮我省|再减|膨胀|分钟前|省了|热销|回购|理由|榜|随时退|有效/;
  for (let i = pay.row + 1; i < headEnd; i++) {
    for (const b of mergeSegments(rows[i])) {
      const t = cleanText(b.text);
      if (t.length < 5 || NOISE.test(t) || !isCjkish(t)) continue;
      const score = hOf(b) * (/【|餐|宴|套/.test(t) ? 1.3 : 1);
      if (score > best) {
        best = score;
        setName = t;
        nameBox = b;
      }
    }
  }
  // 标题太长被折成两行（“……下午茶随 / 心搭”）：第一行几乎占满整行，下一行左对齐、字号相同、紧挨着
  if (nameBox && nameBox.x1 > width * 0.8) {
    const nb = nameBox;
    const h = hOf(nb);
    const tail = rows.slice(0, headEnd).flatMap((r) => r.boxes).find(
      (b) =>
        b !== nb &&
        b.y0 > nb.y0 + h * 0.5 &&
        b.y0 - nb.y1 < h * 0.6 &&
        Math.abs(b.x0 - nb.x0) < width * 0.03 &&
        hOf(b) > h * 0.8 &&
        cleanText(b.text).length <= 12 &&
        /^[一-鿿·（）()【】、\d-]+$/.test(cleanText(b.text)) &&
        !NOISE.test(cleanText(b.text)),
    );
    if (tail) setName += cleanText(tail.text);
  }
  const headText = rows.slice(0, headEnd).map((r) => r.text).join(' ');
  const servings = parseServings(setName) ?? parseServings(headText);
  if (!servings) warnings.push('没看出是几人餐，先按 2 人算');

  /* ---------- 套餐内容 ---------- */
  const groups: NonNullable<ScreenshotResult['deal']>['groups'] = [];
  let cur: (typeof groups)[number] | null = null;
  let pickHint: number | null = null;
  const bodyStart = startIdx >= 0 ? startIdx + 1 : headEnd;
  for (let i = bodyStart; i < rows.length; i++) {
    const row = rows[i];
    if (DETAIL_END.test(cleanText(row.boxes[0].text))) break;
    const right = row.boxes.filter((b) => b.x0 > width * 0.55);
    const rightText = right.map((b) => b.text).join(' ');
    const qty = findQty(rightText);
    const price = findPrices(rightText)[0];
    if (qty || (price && right.length)) {
      const leftBoxes = row.boxes.filter((b) => !right.includes(b));
      const name = cleanDishName(leftBoxes.map((b) => b.text).join(''));
      if (!name) continue;
      if (!cur) {
        cur = { title: '套餐内容', pick: 0, options: [] };
        groups.push(cur);
      }
      cur.options.push({
        name,
        qty: qty?.qty ?? 1,
        unit: qty?.unit,
        claimedPrice: price && price.value > 0 ? price.value : null,
      });
      continue;
    }
    // 不是菜品行：可能是分组标题（“荤菜3选1”“烤鸭”“其他”），也可能是菜名下面的标签（“招牌菜”）
    const pm = row.text.match(/(\d+)\s*选\s*(\d+)/);
    // “下午茶随心搭 10选2(不可重复选)”这类带 N选M 的标题可以长一些，括号里的说明去掉
    const title = cleanDishName(pm ? row.text.replace(/[(（][^()（）]*[)）]\s*$/, '') : row.text);
    if (!title || title.length > (pm ? 24 : 14) || findPrices(row.text).length) continue;
    pickHint = pm ? Number(pm[2]) : null;
    cur = { title: title.replace(/(\d+)\s*选\s*(\d+)/, '').trim() || '套餐内容', pick: pickHint ?? 0, options: [] };
    groups.push(cur);
  }
  const filled = groups.filter((g) => g.options.length > 0);
  filled.forEach((g) => (g.pick = g.pick > 0 ? Math.min(g.pick, g.options.length) : g.options.length));
  // 美团 / 点评开头有一行“【xxx】必点双人套餐 (1份) ¥236”，是整个套餐本身，不是菜
  if (filled.length > 1 && filled[0].options.length === 1) {
    const only = filled[0].options[0];
    if (only.claimedPrice && Math.abs(only.claimedPrice - originalPrice) <= 1) filled.shift();
  }
  if (!filled.length) {
    warnings.push('没认出套餐里的菜品');
    return null;
  }

  /* ---------- 使用规则 ---------- */
  const rules: string[] = [];
  const RULE_RE = /包间|节假日|节日|不可用|限用|仅限|另付|不与|不可同时|预约|堂食|外带|有效/;
  const allTexts = [
    ...rows.slice(0, headEnd).flatMap((r) => r.boxes.flatMap((b) => cleanText(b.text).split(/[·|]/))),
    ...rows.slice(bodyStart).map((r) => r.text),
  ];
  for (const t of allTexts) {
    const s = t.replace(/^[•。·\s目①-⑩]+/, '').replace(/[.…>\s]+$/, '').trim();
    if (s.length < 4 || s.length > 30 || !RULE_RE.test(s) || /^(\d\s*)?\S{2,4}规则$/.test(s) || rules.includes(s)) continue;
    rules.push(s);
  }

  return {
    setName: setName || '未命名套餐',
    servingsMin: servings?.[0] ?? 2,
    servingsMax: servings?.[1] ?? servings?.[0] ?? 2,
    payPrice,
    originalPrice: Math.max(originalPrice, payPrice),
    cuts,
    groups: filled,
    rules: rules.slice(0, 8),
  };
}

/* ------------------------------------------------------------------ */
/* 小程序菜单                                                           */
/* ------------------------------------------------------------------ */

function parseMenu(boxes: OcrBox[], width: number): ScreenshotResult['menu'] {
  const out: ScreenshotResult['menu'] = [];
  const seen = new Set<string>();
  const priceBoxes = boxes.filter((b) => findPrices(b.text).length > 0);
  const nameBoxes = boxes.filter((b) => b.score >= 0.8 && !findPrices(b.text).length && isCjkish(cleanText(b.text)));
  for (const pb of priceBoxes.sort((a, b) => a.y0 - b.y0)) {
    const p = findPrices(pb.text)[0];
    if (!p.value) continue;
    const h = hOf(pb);
    // 菜名在价格正上方、左对齐；或者在同一行的左边
    const cands = nameBoxes
      .map((n) => {
        const above = n.y1 <= pb.y0 + h * 0.3 && pb.y0 - n.y1 < h * 2.5 && Math.abs(n.x0 - pb.x0) < width * 0.06;
        const left = Math.abs((n.y0 + n.y1) / 2 - (pb.y0 + pb.y1) / 2) < h * 0.6 && n.x1 <= pb.x0 + 4;
        if (!above && !left) return null;
        return { n, dist: above ? pb.y0 - n.y1 : (pb.x0 - n.x1) * 0.5 };
      })
      .filter((c): c is { n: OcrBox; dist: number } => !!c)
      .sort((a, b) => a.dist - b.dist);
    let nb = cands[0]?.n;
    // 卡片式菜单（喜茶这类）：菜名在卡片最上面、字号最大，中间隔着标签和介绍，价格在卡片底部。
    // 在上一个价格之后、这个价格之前找左对齐的第一行字；它比紧挨价格的那行字明显更大时，用它当菜名。
    const prevY = priceBoxes.filter((q) => q !== pb && q.y1 <= pb.y0).reduce((m, q) => Math.max(m, q.y1), -Infinity);
    const top = nameBoxes
      .filter((n) => n.y0 > prevY && n.y1 <= pb.y0 && pb.y0 - n.y1 < h * 9 && Math.abs(n.x0 - pb.x0) < width * 0.04)
      .sort((a, b) => a.y0 - b.y0)[0];
    if (top && (!nb || (top !== nb && hOf(top) > hOf(nb) * 1.12 && pb.y0 - nb.y1 < h * 2.5))) nb = top;
    if (!nb) continue;
    const name = cleanDishName(nb.text).split(/[，,]/)[0];
    const key = name.replace(/\s/g, '');
    if (!name || name.length < 2 || seen.has(key)) continue;
    seen.add(key);
    out.push({ name, price: p.value, unit: p.unit, isFrom: p.isFrom || undefined });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 入口                                                                */
/* ------------------------------------------------------------------ */

function findStoreName(rows: Row[]): string | null {
  for (const r of rows) {
    for (const b of r.boxes) {
      const m = cleanText(b.text).match(/([一-鿿A-Za-z·]{2,14})\s*\(([^()]{2,12}店)\)/);
      if (m) return `${m[1].split('·').pop()}(${m[2]})`;
    }
  }
  return null;
}

export function parseOcrPage(page: OcrPage, fileName = ''): ParsedScreenshot {
  const boxes = dedupeBoxes(page.boxes.filter((b) => b.text.trim()));
  const rows = groupRows(boxes);
  const warnings: string[] = [];
  let kind = detectKind(rows);
  const { platform, guessed } = detectPlatform(rows, page, fileName);
  const storeName = findStoreName(rows);
  const width = page.width || Math.max(1, ...boxes.map((b) => b.x1));

  let deal: ScreenshotResult['deal'] = null;
  let menu: ScreenshotResult['menu'] = [];
  if (kind === 'deal') {
    deal = parseDeal(rows, width, warnings);
    if (!deal) kind = 'other';
    if (deal && guessed) warnings.push('美团和大众点评的页面几乎一样，平台是猜的，不对请在下拉框里改');
  } else if (kind === 'menu') {
    menu = parseMenu(boxes, width);
    if (!menu.length) {
      kind = 'other';
      warnings.push('没认出菜名和价格');
    }
  }

  return {
    kind,
    platform: kind === 'menu' ? 'miniapp' : platform,
    storeName,
    deal,
    menu,
    estimates: [],
    warnings,
    platformGuessed: kind === 'deal' && guessed,
  };
}
