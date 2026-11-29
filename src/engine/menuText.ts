import type { MenuDish } from '../types';
import { normalizeName } from './compare';

export interface MenuTextError {
  /** 1 起的行号 */
  line: number;
  text: string;
}

export interface ParsedMenuText {
  dishes: MenuDish[];
  errors: MenuTextError[];
}

/** 行尾价格：可带 ¥/￥，可带“元”，允许两位小数。 */
const TRAILING_PRICE = /^(.*?)\s*(?:[¥￥]\s*)?(\d+(?:\.\d{1,2})?)\s*(元)?[。.]?$/;
const TRAILING_SEPARATOR = /[\s，,：:、|\t]$/;
const NAME_TRAILING_SEPARATOR = /[\s，,：:、|\t]+$/;

/**
 * 把“每行一道菜”的纯文本解析成菜价表。
 * 菜名与价格之间可以是空格、逗号、冒号、制表符；价格可带 ¥/￥，后可带“元”。
 * 空行忽略；解析不了的行进 errors；重复菜名以最后一次为准。
 */
export function parseMenuText(text: string): ParsedMenuText {
  const dishes: MenuDish[] = [];
  const errors: MenuTextError[] = [];

  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;

    const m = line.match(TRAILING_PRICE);
    const price = m ? Number(m[2]) : NaN;
    if (!m || !Number.isFinite(price) || price <= 0) {
      errors.push({ line: i + 1, text: raw });
      return;
    }

    const prefix = m[1];
    const hasYuan = Boolean(m[3]);
    // 菜名和价格之间必须有分隔符、货币符号或“元”，否则“可乐330”这种分不清是菜名还是价格
    const between = line.slice(prefix.length);
    const separated = TRAILING_SEPARATOR.test(prefix) || /[\s¥￥]/.test(between) || hasYuan;
    const name = prefix.replace(NAME_TRAILING_SEPARATOR, '').trim();
    if (!separated || !name) {
      errors.push({ line: i + 1, text: raw });
      return;
    }

    const dish: MenuDish = { name, price: Math.round(price * 100) / 100 };
    const key = normalizeName(name) || name;
    const at = dishes.findIndex((d) => (normalizeName(d.name) || d.name) === key);
    if (at >= 0) dishes[at] = dish;
    else dishes.push(dish);
  });

  return { dishes, errors };
}
