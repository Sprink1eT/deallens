/**
 * OCR 文字 -> 结构化截图结果（纯确定性规则，不调用任何模型 / API）。
 *
 * tesseract.js 的中文输出有两个特点，清洗阶段必须处理：
 * 1. 汉字之间普遍被插入空格（"精 品 酥 不 腻 烤 鸭"）；
 * 2. 货币符号常被误识别（"半" / "￥"），括号也会变形。
 *
 * 解析尽力而为：认不出的字段留空，交给已有的补价 / 手动改价流程兜底。
 */
import type { DealOption, MenuDish, Platform } from '../types';
import type { ScreenshotResult } from '../services/upload';

const PLATFORM_HINTS: [Platform, RegExp][] = [
  ['dianping', /大众点评|必吃榜/],
  ['doushengsheng', /抖省省|平台补贴/],
  ['douyin', /抖音|全网低价|已售/],
  ['meituan', /美团/],
];

const PAY_LABEL = /(?:到手价|团购价|券后价?|抢购价|套餐价|特惠价|实付|售价)/;
const ORIGINAL_LABEL = /(?:原价|门市价|零售价|价值)/;
const QUANTITY_RE = /(?:[xX×*]\s*(\d+)|(\d+)\s*(?:份|只|个|位|张|盒|包|扎|杯|瓶|屉|例|袋))/;

/** 把 OCR 文本清洗成便于规则匹配的行 */
export function cleanOcrText(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) =>
      line
        // 全角符号归一（先归一，才能一起清理符号与汉字之间的空格）
        .replace(/[〈《「【(]/g, '(')
        .replace(/[〉》」】)]/g, ')')
        .replace(/￥/g, '¥')
        // 汉字之间、汉字与括号之间被 OCR 插入的空格
        .replace(/([\u4e00-\u9fff(])\s+(?=[\u4e00-\u9fff)])/g, '$1')
        .replace(/([\u4e00-\u9fff])\s+(?=\()/g, '$1')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean);
}

/** 从一行里抽出金额。OCR 常把 ¥ 认成汉字，故优先取引导词后的数字，再退回行尾数字。 */
export function firstMoney(line: string): number | null {
  const direct = line.match(/[¥￥]\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*元/);
  if (direct) return Number(direct[1] ?? direct[2]);
  const guided = line.match(/(?:到手价|原价|团购价|门市价|零售价|售价|套餐价|券后|实付)[^\d]*(\d+(?:\.\d+)?)/);
  if (guided) return Number(guided[1]);
  const tail = line.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*$/);
  return tail ? Number(tail[1]) : null;
}

/** 去掉行首引导词、序号、数量与价格，留下菜名 */
function dishName(line: string): string {
  return line
    .replace(PAY_LABEL, '')
    .replace(/[¥￥]\s*\d+(?:\.\d+)?\s*(?:元|起)?/g, '')
    .replace(/\d+(?:\.\d+)?\s*元/g, '')
    .replace(QUANTITY_RE, '')
    // 行尾裸数字（数量已单独提取，价格行尾数字也要去掉）
    .replace(/\s+\d+(?:\.\d+)?\s*$/, '')
    .replace(/^[\s\d.、)）]+/, '')
    .trim();
}

function quantityOf(line: string): number {
  const m = line.match(QUANTITY_RE);
  if (!m) return 1;
  const n = Number(m[1] ?? m[2]);
  return Number.isFinite(n) && n > 0 ? Math.min(99, Math.round(n)) : 1;
}

function isNoise(line: string): boolean {
  return /^(?:已售|月售|销量|立即抢购|立即购买|去支付|收藏|分享|客服|返回|须知|有效期)/.test(line) ||
    /^\d{1,2}:\d{2}$/.test(line);
}

function parsePlatform(text: string): Platform | null {
  if (/小程序|扫码点餐/.test(text) && !/美团|点评|抖音|抖省省/.test(text)) return null;
  for (const [platform, re] of PLATFORM_HINTS) if (re.test(text)) return platform;
  return null;
}

/** 解析套餐内容区块 */
function parseDeal(lines: string[]): ScreenshotResult['deal'] {
  let payPrice = 0;
  let originalPrice = 0;
  let setName = '';
  let contentStart = -1;
  let contentEnd = lines.length;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!payPrice && PAY_LABEL.test(line)) payPrice = firstMoney(line) ?? 0;
    if (!originalPrice && ORIGINAL_LABEL.test(line)) originalPrice = firstMoney(line) ?? 0;
    if (!setName && /(?:双人餐|三人餐|四人餐|人餐|套餐|单人餐)/.test(line) && line.length <= 30 && !PAY_LABEL.test(line)) {
      setName = line.replace(/^(?:推荐|热卖|招牌)/, '').trim();
    }
    if (/(?:套餐内容|包含|菜品清单)/.test(line)) contentStart = i + 1;
    if (contentStart > 0 && /(?:使用规则|购买须知|有效期|退改规则)/.test(line)) {
      contentEnd = i;
      break;
    }
  }

  if (contentStart < 0) {
    const firstDish = lines.findIndex((l) => l.length >= 3 && !isNoise(l) && quantityOf(l) > 0);
    contentStart = firstDish >= 0 ? firstDish : 0;
  }
  if (!payPrice || contentStart >= contentEnd) return null;

  const options: DealOption[] = [];
  const rules: string[] = [];
  for (let i = contentStart; i < contentEnd; i++) {
    const raw = lines[i];
    if (!raw || isNoise(raw)) continue;
    if (/(?:不可用|另付|另收|加收|限用|需预约|节假日)/.test(raw) && raw.length <= 30) {
      rules.push(raw.slice(0, 40));
      continue;
    }
    const name = dishName(raw);
    if (!name || name.length < 2 || name.length > 30 || /(?:套餐内容|使用规则|团购详情|合计|共计|小计)/.test(name)) continue;
    const price = firstMoney(raw);
    options.push({
      name,
      qty: quantityOf(raw),
      claimedPrice: price !== null && price > 0 && !/(?:凑数|纸巾|湿巾|餐具|茶位)/.test(name) ? price : undefined,
    });
  }
  if (!options.length) return null;

  return {
    setName: setName || '未命名套餐',
    servingsMin: 2,
    servingsMax: 2,
    payPrice,
    originalPrice: Math.max(originalPrice, payPrice),
    cuts: [],
    groups: [{ title: '套餐内容', pick: options.length, options }],
    rules: rules.slice(0, 8),
  };
}

/** 解析商家菜单页：每行"菜名 价格" */
function parseMenu(lines: string[]): MenuDish[] {
  const seen = new Map<string, MenuDish>();
  for (const line of lines) {
    if (isNoise(line)) continue;
    const price = firstMoney(line);
    if (price === null || price <= 0) continue;
    const name = dishName(line);
    if (!name || name.length < 2 || name.length > 30 || /(?:原价|到手价|合计|小计|已售|月售)/.test(name)) continue;
    seen.set(name, { name, price, isFrom: /起/.test(line) });
  }
  return [...seen.values()];
}

/**
 * 从 OCR 文本里用规则提取参考价（菜名 -> 单价），供补价输入框做默认值。
 * 纯文本规则，不依赖任何模型：只认"菜名 + 金额"且排除引导词/合计行。
 */
function extractEstimates(lines: string[]): { name: string; price: number }[] {
  const out: { name: string; price: number }[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    if (isNoise(line) || PAY_LABEL.test(line) || ORIGINAL_LABEL.test(line)) continue;
    if (/(?:合计|小计|共计|总计|优惠|补贴|已省)/.test(line)) continue;
    const price = firstMoney(line);
    if (price === null || price <= 0) continue;
    const name = dishName(line);
    if (!name || name.length < 2 || name.length > 20 || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, price });
  }
  return out.slice(0, 8);
}

/** 主入口：OCR 文本行 -> 与云函数一致的结构 */
export function parseOcrResult(rawText: string, fileName?: string): ScreenshotResult {
  const lines = cleanOcrText(rawText);
  const text = lines.join('\n');
  const platform = parsePlatform(text);
  const isDeal = /(?:套餐|团购|双人餐|三人餐|四人餐|人餐|到手价|团购价)/.test(text);
  const isMenu = !isDeal && (/(?:菜单|点餐|单点|菜品|价目表)/.test(text) || /小程序/.test(text));
  const kind: ScreenshotResult['kind'] = isDeal ? 'deal' : isMenu ? 'menu' : 'store';

  const deal = isDeal ? parseDeal(lines) : null;
  const menu = isMenu ? parseMenu(lines) : [];

  let storeName: string | null = null;
  for (const line of lines.slice(0, 8)) {
    if (line.length >= 3 && line.length <= 20 && !PAY_LABEL.test(line) && !firstMoney(line) &&
        !/美团|点评|抖音|抖省省|小程序/.test(line)) {
      storeName = line;
      break;
    }
  }

  return {
    kind: deal ? 'deal' : kind,
    platform,
    storeName: storeName || (fileName ? fileName.replace(/\.[^.]+$/, '') : null),
    deal,
    menu,
    estimates: extractEstimates(lines),
  };
}
