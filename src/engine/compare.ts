import type {
  Deal,
  DealAudit,
  DealOption,
  MenuDish,
  Platform,
  PricedGroup,
  PricedOption,
  Store,
  UserTweaks,
  VerdictLevel,
  Voucher,
} from '../types';

/* ------------------------------------------------------------------ */
/* 基础工具                                                            */
/* ------------------------------------------------------------------ */

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const toZhe = (ratio: number) => Math.round(ratio * 100) / 10; // 0.786 -> 7.9

const PADDING_WORDS = ['纸巾', '湿巾', '餐具', '茶位', '一次性', '牙签', '打包', '餐位', '自助小菜', '开胃小菜'];

export function isPaddingName(name: string): boolean {
  return PADDING_WORDS.some((w) => name.includes(w));
}

export function normalizeName(raw: string): string {
  return raw
    .replace(/[（(【\[].*?[）)】\]]/g, (m) => (/半|整|只/.test(m) ? m.replace(/[（()）【】\[\]]/g, '') : ''))
    .replace(/[\s·•、,，.。:：/／\-—_*×xX0-9]+/g, '')
    .replace(/(大份|小份|例|份|位|扎|杯|瓶|个|套|只)$/g, '')
    .trim();
}

function bigrams(s: string): Set<string> {
  const out = new Set<string>();
  if (s.length === 1) out.add(s);
  for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2));
  return out;
}

function isSubsequence(short: string, long: string): boolean {
  let i = 0;
  for (const ch of long) if (ch === short[i]) i++;
  return i === short.length;
}

function similarity(a: string, b: string): number {
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.size || !B.size) return 0;
  let hit = 0;
  A.forEach((g) => {
    if (B.has(g)) hit++;
  });
  return (2 * hit) / (A.size + B.size);
}

/** 在小程序菜单里找最像的那道菜；找不到返回 null。 */
export function matchMenuDish(name: string, menu: MenuDish[]): MenuDish | null {
  const n = normalizeName(name);
  if (!n) return null;
  const HALF = /半只|半份|半$/;
  const wantsHalf = HALF.test(n);
  let best: MenuDish | null = null;
  let bestScore = 0;
  for (const dish of menu) {
    const d = normalizeName(dish.name);
    if (!d) continue;
    const [shorter, longer] = n.length <= d.length ? [n, d] : [d, n];
    let score =
      d === n
        ? 1
        : longer.includes(shorter)
          ? 0.85
          : shorter.length >= 3 && isSubsequence(shorter, longer)
            ? 0.75
            : similarity(n, d);
    const dishHalf = HALF.test(d);
    if (wantsHalf !== dishHalf) score -= 0.3;
    if (score > bestScore) {
      bestScore = score;
      best = dish;
    }
  }
  return bestScore >= 0.6 ? best : null;
}

export function optionKey(dealId: string, groupIndex: number, optionName: string): string {
  return `${dealId}#${groupIndex}#${optionName}`;
}

/* ------------------------------------------------------------------ */
/* 单个套餐审计                                                        */
/* ------------------------------------------------------------------ */

/** 同店其他套餐里逐项标过的价（单价），用来给“只在套餐里出现”的菜兜底。 */
export function storeClaims(store: Store): Map<string, number> {
  const out = new Map<string, number>();
  for (const d of store.deals)
    for (const g of d.groups)
      for (const o of g.options)
        if (typeof o.claimedPrice === 'number' && o.claimedPrice > 0 && !isPaddingName(o.name))
          out.set(normalizeName(o.name), round2(o.claimedPrice / Math.max(1, o.qty || 1)));
  return out;
}

function priceOption(
  deal: Deal,
  groupIndex: number,
  option: DealOption,
  menu: MenuDish[],
  tweaks: UserTweaks,
  claims: Map<string, number>,
): Omit<PricedOption, 'picked'> {
  const key = optionKey(deal.id, groupIndex, option.name);
  const qty = Math.max(1, option.qty || 1);
  const padding = isPaddingName(option.name);
  const userPrice = tweaks.prices[key];

  if (typeof userPrice === 'number' && Number.isFinite(userPrice)) {
    return { option, key, unitPrice: userPrice, lineValue: round2(userPrice * qty), source: 'user', isPadding: padding };
  }

  const dish = padding ? null : matchMenuDish(option.name, menu);
  if (dish) {
    return {
      option,
      key,
      unitPrice: dish.price,
      lineValue: round2(dish.price * qty),
      // 手动录入的价与小程序的价都参与同样的计算，只是来源标签不同
      source: dish.manual ? 'manual' : 'menu',
      matchedName: dish.name,
      isPadding: false,
    };
  }

  if (padding) {
    // 非菜品：店里本来就该给，真实价值记 0
    return { option, key, unitPrice: 0, lineValue: 0, source: 'free', isPadding: true };
  }

  if (typeof option.claimedPrice === 'number' && option.claimedPrice > 0) {
    // 团购页逐项标了价，但小程序查不到：先信它，标成“待核实”
    const unit = round2(option.claimedPrice / qty);
    return { option, key, unitPrice: unit, lineValue: option.claimedPrice, source: 'claimed', isPadding: false };
  }

  const ref = claims.get(normalizeName(option.name));
  if (typeof ref === 'number') {
    return { option, key, unitPrice: ref, lineValue: round2(ref * qty), source: 'claimed', isPadding: false };
  }

  return { option, key, unitPrice: null, lineValue: null, source: 'unknown', isPadding: false };
}

function defaultPicks(options: Omit<PricedOption, 'picked'>[], pick: number): Set<string> {
  const ranked = [...options].sort((a, b) => (b.lineValue ?? -1) - (a.lineValue ?? -1));
  return new Set(ranked.slice(0, pick).map((o) => o.option.name));
}

export function verdictOf(claimedZhe: number, realZhe: number): VerdictLevel {
  if (realZhe >= 10) return 'trap';
  if (realZhe - claimedZhe >= 1.5) return 'watery';
  if (realZhe <= 7) return 'steal';
  return 'fair';
}

export function auditDeal(
  deal: Deal,
  menu: MenuDish[],
  tweaks: UserTweaks = { picks: {}, prices: {} },
  claims: Map<string, number> = new Map(),
): DealAudit {
  let realValue = 0;
  let unknownCount = 0;
  let claimedOnlyCount = 0;
  let paddingValue = 0;

  const groups: PricedGroup[] = deal.groups.map((group, index) => {
    const priced = group.options.map((o) => priceOption(deal, index, o, menu, tweaks, claims));
    const isChoice = group.pick < group.options.length;
    const pickKey = `${deal.id}#${index}`;
    const userPick = tweaks.picks[pickKey];
    const chosen = isChoice
      ? new Set(userPick && userPick.length === group.pick ? userPick : [...defaultPicks(priced, group.pick)])
      : new Set(group.options.map((o) => o.name));

    const options: PricedOption[] = priced.map((p) => ({ ...p, picked: chosen.has(p.option.name) }));
    for (const p of options) {
      if (p.isPadding && typeof p.option.claimedPrice === 'number' && p.picked) {
        paddingValue += p.option.claimedPrice;
      }
      if (!p.picked || p.isPadding) continue;
      if (p.lineValue === null) unknownCount++;
      else realValue += p.lineValue;
      if (p.source === 'claimed') claimedOnlyCount++;
    }
    return { group, index, options };
  });

  realValue = round2(realValue);
  const claimedDiscount = deal.originalPrice > 0 ? toZhe(deal.payPrice / deal.originalPrice) : 10;
  const realDiscount = realValue > 0 ? toZhe(deal.payPrice / realValue) : 10;
  const mid = (deal.servingsMin + deal.servingsMax) / 2;

  return {
    deal,
    groups,
    realValue,
    unknownCount,
    claimedOnlyCount,
    paddingValue: round2(paddingValue),
    water: round2(Math.max(0, deal.originalPrice - realValue)),
    claimedDiscount,
    realDiscount,
    perPerson: round2(deal.payPrice / mid),
    perPersonRange: [round2(deal.payPrice / deal.servingsMax), round2(deal.payPrice / deal.servingsMin)],
    verdict: unknownCount > 0 ? 'pending' : verdictOf(claimedDiscount, realDiscount),
  };
}

/* ------------------------------------------------------------------ */
/* 单点 + 代金券                                                       */
/* ------------------------------------------------------------------ */

/** 用代金券单点同样的菜要花多少（代金券只抵整百，零头原价付）。 */
export function directOrderCost(value: number, vouchers: Voucher[]): { cost: number; label: string } {
  let best = { cost: round2(value), label: '小程序原价单点' };
  for (const v of vouchers) {
    if (v.face <= 0 || v.pay >= v.face) continue;
    const n = Math.floor(value / v.face);
    if (n < 1) continue;
    const cost = round2(n * v.pay + (value - n * v.face));
    if (cost < best.cost) best = { cost, label: `单点 + ${n} 张${v.label}` };
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* 横向：同一套餐，四个平台                                            */
/* ------------------------------------------------------------------ */

export interface CrossRow {
  kind: 'deal' | 'direct';
  platform?: Platform;
  label: string;
  pay: number;
  diffFromBest: number;
  audit?: DealAudit;
}

export interface CrossComparison {
  setKey: string;
  setName: string;
  rows: CrossRow[];
  best: CrossRow;
  worst: CrossRow;
  spread: number;
  /** 套餐内容的真实价值（以第一家为准，选菜一致） */
  realValue: number;
}

export function setKeysWithMultiplePlatforms(store: Store): string[] {
  const map = new Map<string, Set<Platform>>();
  for (const d of store.deals) {
    if (!map.has(d.setKey)) map.set(d.setKey, new Set());
    map.get(d.setKey)!.add(d.platform);
  }
  return [...map.entries()].filter(([, s]) => s.size > 1).map(([k]) => k);
}

/** 横向比较时各平台选菜保持一致：把第一个平台的选择同步给同套餐的其他平台。 */
export function syncPicksAcrossSet(store: Store, setKey: string, tweaks: UserTweaks): UserTweaks {
  const deals = store.deals.filter((d) => d.setKey === setKey);
  if (deals.length < 2) return tweaks;
  const lead = deals[0];
  const picks = { ...tweaks.picks };
  lead.groups.forEach((_, gi) => {
    const p = tweaks.picks[`${lead.id}#${gi}`];
    if (!p) return;
    for (const d of deals.slice(1)) {
      const g = d.groups[gi];
      if (!g) continue;
      const names = p.filter((n) => g.options.some((o) => o.name === n));
      if (names.length === g.pick) picks[`${d.id}#${gi}`] = names;
    }
  });
  return { ...tweaks, picks };
}

export function compareAcrossPlatforms(store: Store, setKey: string, tweaks: UserTweaks): CrossComparison | null {
  const deals = store.deals.filter((d) => d.setKey === setKey);
  if (!deals.length) return null;
  const synced = syncPicksAcrossSet(store, setKey, tweaks);
  const audits = deals.map((d) => auditDeal(d, store.menu, synced, storeClaims(store)));
  const rows: CrossRow[] = audits.map((a) => ({
    kind: 'deal',
    platform: a.deal.platform,
    label: a.deal.platform,
    pay: a.deal.payPrice,
    diffFromBest: 0,
    audit: a,
  }));

  const realValue = audits[0].realValue;
  if (realValue > 0 && audits[0].unknownCount === 0) {
    const direct = directOrderCost(realValue, store.vouchers);
    rows.push({ kind: 'direct', label: direct.label, pay: direct.cost, diffFromBest: 0 });
  }

  rows.sort((a, b) => a.pay - b.pay);
  const best = rows[0];
  rows.forEach((r) => (r.diffFromBest = round2(r.pay - best.pay)));
  const worst = rows[rows.length - 1];
  return {
    setKey,
    setName: deals[0].setName,
    rows,
    best,
    worst,
    spread: round2(worst.pay - best.pay),
    realValue,
  };
}

/* ------------------------------------------------------------------ */
/* 纵向：同一平台，不同套餐                                            */
/* ------------------------------------------------------------------ */

export interface SetRanking {
  platform: Platform;
  audits: DealAudit[];
  /** 真实折扣最低（同样的钱换到最多菜）的套餐 */
  bestValue: DealAudit;
  /** 人均最便宜的套餐 */
  cheapestPerPerson: DealAudit;
}

export function platformsWithMultipleSets(store: Store): Platform[] {
  const count = new Map<Platform, number>();
  store.deals.forEach((d) => count.set(d.platform, (count.get(d.platform) ?? 0) + 1));
  return [...count.entries()].filter(([, n]) => n > 1).map(([p]) => p);
}

export function rankSetsOnPlatform(store: Store, platform: Platform, tweaks: UserTweaks): SetRanking | null {
  const claims = storeClaims(store);
  const audits = store.deals
    .filter((d) => d.platform === platform)
    .map((d) => auditDeal(d, store.menu, tweaks, claims))
    .sort((a, b) => a.deal.servingsMin - b.deal.servingsMin || a.deal.payPrice - b.deal.payPrice);
  if (!audits.length) return null;
  const known = audits.filter((a) => a.unknownCount === 0);
  const pool = known.length ? known : audits;
  const bestValue = [...pool].sort((a, b) => a.realDiscount - b.realDiscount)[0];
  const cheapestPerPerson = [...audits].sort((a, b) => a.perPerson - b.perPerson)[0];
  return { platform, audits, bestValue, cheapestPerPerson };
}

/* ------------------------------------------------------------------ */
/* 补价：列出需要用户确认价格的菜                                      */
/* ------------------------------------------------------------------ */

export interface PriceQuestion {
  key: string;
  dealId: string;
  name: string;
  qty: number;
  unit?: string;
  suggested: number | null;
  source: 'claimed' | 'unknown';
}

export function priceQuestions(store: Store, tweaks: UserTweaks): PriceQuestion[] {
  const seen = new Set<string>();
  const out: PriceQuestion[] = [];
  const claims = storeClaims(store);
  for (const deal of store.deals) {
    // 用“没补过价”的状态判断哪些菜需要问，补过的也留在列表里方便修改
    const audit = auditDeal(deal, store.menu, { picks: tweaks.picks, prices: {} }, claims);
    for (const g of audit.groups) {
      for (const o of g.options) {
        if (o.isPadding) continue;
        if (o.source !== 'unknown' && o.source !== 'claimed') continue;
        const norm = normalizeName(o.option.name);
        if (seen.has(norm)) continue;
        seen.add(norm);
        out.push({
          key: o.key,
          dealId: deal.id,
          name: o.option.name,
          qty: o.option.qty,
          unit: o.option.unit,
          suggested: o.unitPrice,
          source: o.source,
        });
      }
    }
  }
  return out;
}

/** 补一道菜的价，同名菜在所有套餐里一起生效。 */
export function applyPriceToAll(store: Store, tweaks: UserTweaks, name: string, unitPrice: number): UserTweaks {
  const norm = normalizeName(name);
  const prices = { ...tweaks.prices };
  store.deals.forEach((d) =>
    d.groups.forEach((g, gi) =>
      g.options.forEach((o) => {
        if (normalizeName(o.name) === norm) prices[optionKey(d.id, gi, o.name)] = unitPrice;
      }),
    ),
  );
  return { ...tweaks, prices };
}
