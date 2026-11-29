import type { ReactNode } from 'react';
import type { DealAudit, Platform, PriceSource, VerdictLevel } from '../types';
import { PLATFORM_META } from '../types';

export function yuan(n: number, opts: { sign?: boolean } = {}): string {
  const abs = Math.abs(n);
  const s = Number.isInteger(abs) ? String(abs) : abs.toFixed(2).replace(/0$/, '');
  const sign = opts.sign ? (n > 0 ? '+' : n < 0 ? '−' : '') : n < 0 ? '−' : '';
  return `${sign}¥${s}`;
}

export function Money({ value, className = '', sign }: { value: number; className?: string; sign?: boolean }) {
  return <span className={`num ${className}`}>{yuan(value, { sign })}</span>;
}

export function PlatformBadge({ platform, size = 'md' }: { platform: Platform; size?: 'sm' | 'md' }) {
  const meta = PLATFORM_META[platform];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line-2 bg-card font-medium text-ink ${
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm'
      }`}
    >
      <span className="size-2 rounded-full" style={{ background: meta.color }} aria-hidden />
      {meta.name}
    </span>
  );
}

export const VERDICT: Record<VerdictLevel, { seal: string; title: string; tone: string; text: string }> = {
  trap: { seal: '反薅', title: '比单点还贵', tone: 'text-red', text: '挤掉水分后，团购价已经不比照着菜单单点便宜。' },
  watery: { seal: '注水', title: '水分偏多', tone: 'text-red', text: '宣传的折扣比实际能省的多出一截。' },
  fair: { seal: '属实', title: '折扣基本属实', tone: 'text-amber', text: '标的折扣和按菜单算出来的差不多。' },
  steal: { seal: '真香', title: '实打实地省', tone: 'text-green', text: '按菜单单点算，确实省下了不少。' },
  pending: { seal: '待核', title: '还差几个菜价', tone: 'text-ink-3', text: '有菜在小程序里查不到价格，补上就能下结论。' },
};

export function Seal({ level, size = 64, animate = false }: { level: VerdictLevel; size?: number; animate?: boolean }) {
  const v = VERDICT[level];
  return (
    <span
      className={`seal ${v.tone} ${animate ? 'stamp-in' : ''} rotate-[-10deg] bg-card/70`}
      style={{ width: size, height: size, fontSize: size * 0.3 }}
      aria-label={`结论：${v.title}`}
    >
      <span className="flex flex-col items-center leading-none">
        <span>{v.seal.slice(0, 1)}</span>
        <span className="mt-[0.12em]">{v.seal.slice(1)}</span>
      </span>
    </span>
  );
}

export const SOURCE_META: Record<PriceSource, { label: string; className: string }> = {
  menu: { label: '小程序实价', className: 'bg-green-soft text-green' },
  manual: { label: '你录入的价', className: 'bg-amber-soft text-[#8a5a12]' },
  user: { label: '你补的价', className: 'bg-amber-soft text-[#8a5a12]' },
  claimed: { label: '团购页标价', className: 'bg-paper-2 text-ink-2' },
  free: { label: '凑数项', className: 'bg-red-soft text-red-deep' },
  unknown: { label: '待补价', className: 'bg-paper-3 text-ink-2' },
};

export function SourceTag({ source }: { source: PriceSource }) {
  const m = SOURCE_META[source];
  return <span className={`inline-block whitespace-nowrap rounded px-1.5 py-px text-[11px] font-medium ${m.className}`}>{m.label}</span>;
}

export function SectionHeading({ kicker, title, children }: { kicker: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 max-w-3xl sm:mb-8">
      <p className="mb-2 text-sm font-semibold tracking-[0.2em] text-red">{kicker}</p>
      <h2 className="font-serif text-[28px] leading-tight text-balance font-black text-ink sm:text-4xl">{title}</h2>
      {children && <div className="mt-3 text-[15px] text-ink-2 sm:text-base">{children}</div>}
    </div>
  );
}

/** 水分拆解：原价 = 菜品实价 + 标价虚高 + 凑数项 + 说不清的部分 */
export function waterParts(a: DealAudit) {
  let inflation = 0;
  for (const g of a.groups)
    for (const o of g.options) {
      if (!o.picked || o.isPadding || o.source !== 'menu') continue;
      if (typeof o.option.claimedPrice === 'number' && o.lineValue !== null)
        inflation += Math.max(0, o.option.claimedPrice - o.lineValue);
    }
  inflation = Math.round(inflation * 100) / 100;
  const padding = a.paddingValue;
  const unexplained = Math.max(0, Math.round((a.water - inflation - padding) * 100) / 100);
  return { inflation, padding, unexplained };
}

export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'red' | 'green' | 'amber' }) {
  const cls = {
    neutral: 'bg-paper-2 text-ink-2',
    red: 'bg-red-soft text-red-deep',
    green: 'bg-green-soft text-green',
    amber: 'bg-amber-soft text-[#8a5a12]',
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{children}</span>;
}
