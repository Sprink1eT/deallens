import { Store as StoreIcon } from 'lucide-react';
import type { CrossComparison } from '../engine/compare';
import { PLATFORM_META } from '../types';
import { Money, PlatformBadge, yuan } from './ui';

interface Props {
  cmp: CrossComparison;
  onOpenDeal: (dealId: string) => void;
}

export function CrossPlatform({ cmp, onOpenDeal }: Props) {
  const dealRows = cmp.rows.filter((r) => r.kind === 'deal');
  const bestDeal = dealRows[0];
  const worstDeal = dealRows[dealRows.length - 1];
  const direct = cmp.rows.find((r) => r.kind === 'direct');
  const maxDiff = Math.max(1, ...cmp.rows.map((r) => r.diffFromBest));
  const worstClaimsLowest = worstDeal?.audit?.deal.cuts.some((c) => c.label.includes('全网低价'));
  const sameCheapest = dealRows.filter((r) => r.pay === bestDeal.pay);

  return (
    <div>
      <div className="mb-5 rounded-xl border border-line bg-card px-4 py-4 sm:px-5">
        <p className="font-serif text-lg font-bold text-ink sm:text-xl">
          同一个「{cmp.setName}」，
          {dealRows.length > 1 && worstDeal.pay > bestDeal.pay ? (
            <>
              最贵的{' '}
              <span className="text-red">{PLATFORM_META[worstDeal.platform!].name}</span> 比最便宜的
              {sameCheapest.length > 1 ? sameCheapest.map((r) => PLATFORM_META[r.platform!].short).join(' / ') : PLATFORM_META[bestDeal.platform!].name}
              多花 <Money value={worstDeal.pay - bestDeal.pay} className="text-red" />
            </>
          ) : (
            '各平台价格一样'
          )}
        </p>
        {worstClaimsLowest && (
          <p className="mt-1.5 text-sm text-ink-2">
            讽刺的是，{PLATFORM_META[worstDeal.platform!].name}的页面上写着“全网低价”。
          </p>
        )}
        {direct && (
          <p className="mt-1.5 text-sm text-ink-2">
            如果不买团购，照着小程序把同样的菜点一遍，{direct.label}要 <Money value={direct.pay} className="font-semibold text-ink" />，
            最便宜的团购能省 <Money value={direct.pay - bestDeal.pay} className="font-semibold text-green" />。
          </p>
        )}
      </div>

      <ol className="space-y-2.5">
        {cmp.rows.map((row, i) => {
          const isBest = i === 0 || row.pay === cmp.rows[0].pay;
          return (
            <li key={`${row.kind}-${row.platform ?? row.label}`}>
              <button
                type="button"
                disabled={!row.audit}
                onClick={() => row.audit && onOpenDeal(row.audit.deal.id)}
                className={`group grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 rounded-xl border px-4 py-3 text-left transition sm:grid-cols-[150px_1fr_auto] ${
                  isBest ? 'border-green/50 bg-green-soft/50' : 'border-line bg-card hover:border-line-2'
                } ${row.audit ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <span className="flex items-center gap-2">
                  {row.platform ? (
                    <PlatformBadge platform={row.platform} />
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-ink-3 px-2.5 py-1 text-sm text-ink-2">
                      <StoreIcon className="size-3.5" aria-hidden />
                      小程序单点
                    </span>
                  )}
                  {isBest && <span className="rounded bg-green px-1.5 py-px text-[11px] font-semibold text-white">最省</span>}
                </span>

                <span className="order-3 col-span-2 flex items-center gap-3 sm:order-none sm:col-span-1">
                  <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-paper-2">
                    <span
                      className={`absolute inset-y-0 left-0 rounded-full ${row.diffFromBest === 0 ? 'bg-green' : 'bg-red/80'}`}
                      style={{ width: `${row.diffFromBest === 0 ? 4 : 8 + (row.diffFromBest / maxDiff) * 92}%` }}
                    />
                  </span>
                  <span className={`num w-20 text-right text-sm ${row.diffFromBest === 0 ? 'text-green' : 'text-red'}`}>
                    {row.diffFromBest === 0 ? '最低价' : yuan(row.diffFromBest, { sign: true })}
                  </span>
                </span>

                <span className="text-right">
                  <Money value={row.pay} className="text-2xl font-bold text-ink" />
                  {row.kind === 'direct' && <span className="block text-[11px] text-ink-3">{row.label}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-ink-3">所有平台按同一份选菜计算，点任意一行可以看这一单的拆解。</p>
    </div>
  );
}
