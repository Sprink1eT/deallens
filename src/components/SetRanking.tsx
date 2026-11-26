import { Users } from 'lucide-react';
import type { SetRanking as Ranking } from '../engine/compare';
import { PLATFORM_META } from '../types';
import { Money, Seal, VERDICT } from './ui';

interface Props {
  ranking: Ranking;
  onOpenDeal: (dealId: string) => void;
}

/** 折扣尺：5 折到 12 折，标称折扣画空心圆，真实折扣画实心圆，中间连线就是水分。 */
const MIN = 5;
const MAX = 12;
const pos = (zhe: number) => `${((Math.min(MAX, Math.max(MIN, zhe)) - MIN) / (MAX - MIN)) * 100}%`;

export function SetRanking({ ranking, onOpenDeal }: Props) {
  const { audits, bestValue, cheapestPerPerson } = ranking;
  const platformName = PLATFORM_META[ranking.platform].name;

  return (
    <div>
      <div className="mb-5 rounded-xl border border-line bg-card px-4 py-4 sm:px-5">
        <p className="font-serif text-lg font-bold text-ink sm:text-xl">
          {platformName}上的 {audits.length} 个套餐里，按菜单算最值的是「
          <span className="text-green">{bestValue.deal.setName}</span>」，真实 {bestValue.realDiscount} 折。
        </p>
        <p className="mt-1.5 text-sm text-ink-2">
          人均最便宜的是「{cheapestPerPerson.deal.setName}」，每人 <Money value={cheapestPerPerson.perPerson} className="font-semibold text-ink" />。
          人越多的套餐不一定越划算，先看人数，再看真实折扣。
        </p>
      </div>

      <div className="mb-2 hidden grid-cols-[1.4fr_90px_90px_1.2fr_64px] items-end gap-4 px-4 text-xs text-ink-3 md:grid">
        <span>套餐</span>
        <span className="text-right">到手价</span>
        <span className="text-right">人均</span>
        <span>
          折扣尺 <span className="ml-1 inline-block size-2 rounded-full border border-ink-3 align-middle" /> 标称
          <span className="ml-2 inline-block size-2 rounded-full bg-red align-middle" /> 真实
        </span>
        <span className="text-center">结论</span>
      </div>

      <ul className="space-y-2.5">
        {audits.map((a) => {
          const isBest = a.deal.id === bestValue.deal.id;
          const v = VERDICT[a.verdict];
          const servings =
            a.deal.servingsMin === a.deal.servingsMax ? `${a.deal.servingsMin} 人` : `${a.deal.servingsMin}-${a.deal.servingsMax} 人`;
          return (
            <li key={a.deal.id}>
              <button
                type="button"
                onClick={() => onOpenDeal(a.deal.id)}
                className={`grid w-full grid-cols-[1fr_auto] gap-x-4 gap-y-3 rounded-xl border px-4 py-3.5 text-left transition md:grid-cols-[1.4fr_90px_90px_1.2fr_64px] md:items-center ${
                  isBest ? 'border-green/50 bg-green-soft/50' : 'border-line bg-card hover:border-line-2'
                }`}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-xs text-ink-3">
                    <Users className="size-3.5" aria-hidden />
                    {servings}
                    {isBest && <span className="rounded bg-green px-1.5 py-px text-[11px] font-semibold text-white">最值</span>}
                  </span>
                  <span className="mt-0.5 block truncate font-serif text-base font-bold text-ink">{a.deal.setName}</span>
                </span>

                <span className="text-right md:order-none">
                  <Money value={a.deal.payPrice} className="text-xl font-bold text-ink" />
                  <span className="block text-xs text-ink-3 md:hidden">
                    人均 <Money value={a.perPerson} />
                  </span>
                </span>

                <span className="hidden text-right md:block">
                  <Money value={a.perPerson} className="text-lg text-ink-2" />
                </span>

                <span className="col-span-2 md:col-span-1">
                  <span className="relative block h-7">
                    <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line-2" />
                    <span className="absolute top-1/2 h-px -translate-y-1/2 bg-ink-3" style={{ left: pos(10), width: '1px', height: '10px' }} />
                    {a.verdict !== 'pending' && (
                      <span
                        className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded bg-red/40"
                        style={{
                          left: pos(Math.min(a.claimedDiscount, a.realDiscount)),
                          width: `calc(${pos(Math.max(a.claimedDiscount, a.realDiscount))} - ${pos(Math.min(a.claimedDiscount, a.realDiscount))})`,
                        }}
                      />
                    )}
                    <span
                      className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink-3 bg-card"
                      style={{ left: pos(a.claimedDiscount) }}
                      title={`标称 ${a.claimedDiscount} 折`}
                    />
                    {a.verdict !== 'pending' && (
                      <span
                        className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red"
                        style={{ left: pos(a.realDiscount) }}
                        title={`真实 ${a.realDiscount} 折`}
                      />
                    )}
                  </span>
                  <span className="flex justify-between text-[11px] text-ink-3">
                    <span>
                      标称 <span className="num">{a.claimedDiscount}</span> 折
                    </span>
                    <span className={a.verdict === 'pending' ? 'text-ink-3' : 'font-semibold text-red'}>
                      {a.verdict === 'pending' ? `差 ${a.unknownCount} 个菜价，点开补上` : `真实 ${a.realDiscount} 折`}
                    </span>
                  </span>
                </span>

                <span className="hidden justify-center md:flex">
                  <Seal level={a.verdict} size={46} />
                </span>
                <span className="sr-only">{v.title}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-ink-3">折扣尺上 10 折的竖线代表“和单点一样贵”，红点越靠左越划算。点任意一行可以改选菜、补价格。</p>
    </div>
  );
}
