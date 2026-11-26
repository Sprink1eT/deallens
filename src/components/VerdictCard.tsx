import { AlertTriangle } from 'lucide-react';
import type { DealAudit } from '../types';
import { Money, PlatformBadge, Seal, VERDICT, waterParts, yuan } from './ui';

interface Props {
  audit: DealAudit;
  storeName: string;
  storeTag?: string;
  compact?: boolean;
}

/** 一张“点菜单”样式的判决卡：标称折扣 vs 真实折扣，以及原价里的水分是怎么来的。 */
export function VerdictCard({ audit, storeName, storeTag, compact = false }: Props) {
  const { deal } = audit;
  const v = VERDICT[audit.verdict];
  const parts = waterParts(audit);
  const total = Math.max(deal.originalPrice, audit.realValue);
  const seg = [
    { label: '菜品实价', value: Math.min(audit.realValue, total), cls: 'bg-ink' },
    { label: '标价虚高', value: parts.inflation, cls: 'bg-amber' },
    { label: '凑数项', value: parts.padding, cls: 'bg-red' },
    { label: '对不上的原价', value: parts.unexplained, cls: 'bg-line-2' },
  ].filter((s) => s.value > 0);

  const pad = compact ? 'px-4 py-5' : 'px-5 py-6 sm:px-7 sm:py-7';

  return (
    <article className={`ticket rounded-sm shadow-card ${pad}`} aria-label={`${storeName} ${deal.setName} 判决`}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
            <PlatformBadge platform={deal.platform} size="sm" />
            {storeTag && <span>{storeTag}</span>}
          </div>
          <h3 className={`mt-2 font-serif font-black text-ink ${compact ? 'text-lg' : 'text-xl sm:text-2xl'}`}>{storeName}</h3>
          <p className="text-sm text-ink-2">
            {deal.setName} · 到手 <Money value={deal.payPrice} className="font-semibold text-ink" />
          </p>
        </div>
        <Seal level={audit.verdict} size={compact ? 58 : 72} animate />
      </header>

      <div className="dash my-4" />

      <div className="grid grid-cols-2 items-end gap-3">
        <div>
          <p className="text-xs text-ink-3">团购页写着</p>
          <p className="num text-ink-3 line-through decoration-red/60 decoration-2">
            <span className={compact ? 'text-3xl' : 'text-4xl'}>{audit.claimedDiscount}</span>
            <span className="ml-0.5 text-base">折</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-ink-3">按小程序菜价算</p>
          <p className={`num font-bold ${v.tone}`}>
            <span className={compact ? 'text-[44px] leading-none' : 'text-[56px] leading-none'}>
              {audit.verdict === 'pending' ? '?' : audit.realDiscount}
            </span>
            <span className="ml-0.5 text-lg">折</span>
          </p>
        </div>
      </div>

      <p className={`mt-3 font-serif font-bold ${v.tone} ${compact ? 'text-base' : 'text-lg'}`}>{v.title}</p>
      <p className="text-sm text-ink-2">{v.text}</p>

      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs text-ink-3">
          <span>
            团购页原价 <Money value={deal.originalPrice} />
          </span>
          <span>
            水分 <Money value={audit.water} className="font-semibold text-red" />
          </span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-paper-2" role="img" aria-label="原价构成">
          {seg.map((s) => (
            <div key={s.label} className={s.cls} style={{ width: `${(s.value / total) * 100}%` }} />
          ))}
        </div>
        <ul className={`mt-2.5 grid gap-x-4 gap-y-1 text-xs text-ink-2 grid-cols-2`}>
          {seg.map((s) => (
            <li key={s.label} className="flex items-center gap-1.5">
              <span className={`size-2 rounded-sm ${s.cls}`} />
              {s.label} <span className="num font-semibold text-ink">{yuan(s.value)}</span>
            </li>
          ))}
        </ul>
      </div>

      {deal.rules.some((r) => /另|不可用|锅底|加收/.test(r)) && (
        <ul className="mt-4 space-y-1 rounded-md bg-paper-2/70 px-3 py-2 text-xs text-ink-2">
          {deal.rules
            .filter((r) => /另|不可用|锅底|加收/.test(r))
            .slice(0, compact ? 2 : 4)
            .map((r) => (
              <li key={r} className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber" aria-hidden />
                {r}
              </li>
            ))}
        </ul>
      )}
    </article>
  );
}
