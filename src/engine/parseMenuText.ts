/**
 * 手动录入菜价表：把用户粘贴的宽松文本解析成菜品列表。
 * 纯字符串规则，不依赖 OCR 或任何模型。
 */
import type { MenuDish } from '../types';
import { normalizeName } from './compare';

export interface MenuParseError {
  line: number;
  text: string;
}

export interface MenuParseResult {
  dishes: MenuDish[];
  errors: MenuParseError[];
}

/** 行内价格：¥35 / ￥35 / 35 / 35元，数字可带两位小数 */
const PRICE_RE = /(?:[¥￥]\s*)?(\d+(?:\.\d{1,2})?)\s*元?\s*$/;

/**
 * 解析宽松文本。支持：
 *   精品酥不腻烤鸭(半只) 119
 *   鸭饼，12
 *   宫保鸡丁：¥35
 *   酸梅汤 15元
 * 重复菜名（按 normalizeName 归一后比较，如“宫保鸡丁”和“宫保鸡丁（份）”）取最后一个价格；
 * 空行忽略；无价格/非正数行记入 errors。
 */
export function parseMenuText(text: string): MenuParseResult {
  const lines = text.split(/\r?\n/);
  const dishes: MenuDish[] = [];
  const errors: MenuParseError[] = [];
  const index = new Map<string, number>();

  lines.forEach((raw, i) => {
    const lineNo = i + 1;
    const line = raw.trim();
    if (!line) return;

    const m = line.match(PRICE_RE);
    // 负数价格（如 -5）会被 PRICE_RE 误匹配成末尾的 5，需显式排除
    if (!m || /[¥￥\s]-\s*\d/.test(line)) {
      errors.push({ line: lineNo, text: line });
      return;
    }
    const price = Number(m[1]);
    if (!(price > 0) || !Number.isFinite(price)) {
      errors.push({ line: lineNo, text: line });
      return;
    }
    const name = line
      .slice(0, m.index)
      .replace(/[\s,，:：\t]+$/, '')
      .trim();
    if (!name) {
      errors.push({ line: lineNo, text: line });
      return;
    }

    const dish: MenuDish = { name, price, isManual: true };
    const key = normalizeName(name) || name;
    if (index.has(key)) dishes[index.get(key)!] = dish;
    else {
      index.set(key, dishes.length);
      dishes.push(dish);
    }
  });

  return { dishes, errors };
}
