/** 团购平台（固定四个）。商家小程序菜单单独作为“实价参照”，不算团购平台。 */
export type Platform = 'meituan' | 'dianping' | 'douyin' | 'doushengsheng';

export const PLATFORMS: Platform[] = ['meituan', 'dianping', 'douyin', 'doushengsheng'];

export const PLATFORM_META: Record<Platform, { name: string; short: string; color: string }> = {
  meituan: { name: '美团', short: '美团', color: '#E8A317' },
  dianping: { name: '大众点评', short: '点评', color: '#E4572E' },
  douyin: { name: '抖音团购', short: '抖音', color: '#2B2B2B' },
  doushengsheng: { name: '抖省省', short: '抖省省', color: '#D6336C' },
};

/** 商家小程序菜单里的一道菜（真实单点价）。 */
export interface MenuDish {
  name: string;
  price: number;
  unit?: string;
  /** “39起”这类起步价 */
  isFrom?: boolean;
  /** 用户手动录入的菜价（与 OCR 识别价区分来源标签） */
  isManual?: boolean;
}

/** 套餐里的一项。claimedPrice 是团购页给这项标的价格（很多平台标 ¥0，只给总零售价）。 */
export interface DealOption {
  name: string;
  qty: number;
  unit?: string;
  claimedPrice?: number | null;
}

/** 套餐分组。pick < options.length 表示“N选pick”，否则全部都给。 */
export interface DealGroup {
  title: string;
  pick: number;
  options: DealOption[];
}

export interface PriceCut {
  label: string;
  amount: number;
}

export interface Deal {
  id: string;
  platform: Platform;
  /** 同一套餐在不同平台上用同一个 setKey，用于横向比价 */
  setKey: string;
  setName: string;
  servingsMin: number;
  servingsMax: number;
  /** 到手价 */
  payPrice: number;
  /** 平台标的“原价 / 零售价 / 门市价” */
  originalPrice: number;
  cuts: PriceCut[];
  groups: DealGroup[];
  rules: string[];
}

export interface Voucher {
  label: string;
  pay: number;
  face: number;
}

export interface Store {
  id: string;
  name: string;
  area?: string;
  note?: string;
  isFictional?: boolean;
  menu: MenuDish[];
  deals: Deal[];
  vouchers: Voucher[];
  /** 参考价（菜名 → 单价），只作为补价输入框的默认值。本地 OCR 不给参考价，查不到的菜一律请用户确认 */
  estimates?: Record<string, number>;
}

/** 价格来源：小程序实价 > 用户补价 > 团购页标价 > 未知 */
export type PriceSource = 'menu' | 'user' | 'claimed' | 'free' | 'unknown';

export interface PricedOption {
  option: DealOption;
  key: string;
  unitPrice: number | null;
  lineValue: number | null;
  source: PriceSource;
  matchedName?: string;
  isPadding: boolean;
  picked: boolean;
}

export interface PricedGroup {
  group: DealGroup;
  index: number;
  options: PricedOption[];
}

export type VerdictLevel = 'trap' | 'watery' | 'fair' | 'steal' | 'pending';

export interface DealAudit {
  deal: Deal;
  groups: PricedGroup[];
  /** 选中菜品按真实单点价算出的价值（不含凑数项） */
  realValue: number;
  /** 价格未知的已选项数量 */
  unknownCount: number;
  /** 价格来自团购页自报、小程序查不到的已选项数量 */
  claimedOnlyCount: number;
  /** 纸巾湿巾餐具茶位这类非菜品在“原价”里占的钱 */
  paddingValue: number;
  /** 原价 − 真实价值（>0 即水分） */
  water: number;
  claimedDiscount: number;
  realDiscount: number;
  perPerson: number;
  perPersonRange: [number, number];
  verdict: VerdictLevel;
}

/** 用户的选菜和补价，key 见 optionKey() */
export interface UserTweaks {
  picks: Record<string, string[]>;
  prices: Record<string, number>;
}
