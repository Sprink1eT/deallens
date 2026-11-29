import type { DealAudit } from '../types';
import { yuan } from '../components/ui';

/** 同套餐在一个平台上的到手价，name 用平台短名（美团 / 点评 / 抖音 / 抖省省） */
export interface SharePlatformPrice {
  name: string;
  pay: number;
}

export interface ShareTextInput {
  storeName: string;
  setName: string;
  /** 当前选中的这一单（已含用户的选菜和补价） */
  audit: DealAudit;
  platforms: SharePlatformPrice[];
  /** 站点地址，例如 https://xxx.qoder.zone；末尾斜杠会被去掉 */
  origin: string;
}

const WARNING_RE = /不可用|限用|仅限|另收|另付|加收|锅底|包间/;

/** 从使用规则里挑一条值得发进群里的硬限制（没有就返回 null） */
export function pickRestriction(rules: string[]): string | null {
  return rules.find((r) => WARNING_RE.test(r)) ?? null;
}

function platformLine(platforms: SharePlatformPrice[]): string | null {
  if (platforms.length < 2) return null;
  const sorted = [...platforms].sort((a, b) => a.pay - b.pay);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const spread = Math.round((worst.pay - best.pay) * 100) / 100;
  if (spread <= 0) return `${sorted.map((p) => p.name).join(' / ')} 同价 ${yuan(best.pay)}`;
  const bestNames = sorted.filter((p) => p.pay === best.pay).map((p) => p.name).join(' / ');
  const worstNames = sorted.filter((p) => p.pay === worst.pay).map((p) => p.name).join(' / ');
  return `${bestNames} ${yuan(best.pay)} 最省，${worstNames}贵 ${yuan(spread)}`;
}

function priceLine(audit: DealAudit): string {
  if (audit.unknownCount > 0) return `还有 ${audit.unknownCount} 道菜没价格，补上才能下结论`;
  if (audit.realValue > 0) return `按小程序单点要 ${yuan(audit.realValue)}，真实 ${audit.realDiscount} 折`;
  return `团购到手 ${yuan(audit.deal.payPrice)}，没有可对照的小程序菜价`;
}

/** 把当前结论写成一条能直接发进宿舍群的文字，最多 5 行。 */
export function buildShareText(input: ShareTextInput): string {
  const { storeName, setName, audit, platforms, origin } = input;
  const lines = [`【团购照妖镜】${storeName} ${setName}`.replace(/\s+/g, ' ').trim()];

  const platform = platformLine(platforms);
  if (platform) lines.push(platform);

  lines.push(priceLine(audit));

  const warning = pickRestriction(audit.deal.rules);
  if (warning) lines.push(`⚠ ${warning}`);

  lines.push(`—— 自己照一下：${origin.replace(/\/+$/, '')}/#/app`);
  return lines.join('\n');
}
