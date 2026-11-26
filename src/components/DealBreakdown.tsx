import { Check } from 'lucide-react';
import { useState } from 'react';
import type { DealAudit, PricedGroup, Store, UserTweaks } from '../types';
import { applyPriceToAll } from '../engine/compare';
import { Money, PlatformBadge, SourceTag, yuan } from './ui';
import { VerdictCard } from './VerdictCard';

interface Props {
  store: Store;
  audit: DealAudit;
  tweaks: UserTweaks;
  onChange: (next: UserTweaks) => void;
}

function PriceInput({ onSave, suggested }: { onSave: (v: number) => void; suggested: number | null }) {
  const [val, setVal] = useState(suggested ? String(suggested) : '');
  const n = Number(val);
  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (n > 0) onSave(n);
      }}
    >
      <label className="flex items-center rounded-md border border-line-2 bg-card px-2 focus-within:border-amber">
        <span className="text-sm text-ink-3">¥</span>
        <input
          inputMode="decimal"
          value={val}
          onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))}
          placeholder="单价"
          aria-label="补充单价"
          className="num w-14 bg-transparent py-1 text-right text-sm outline-none"
        />
      </label>
      <button
        type="submit"
        disabled={!(n > 0)}
        className="rounded-md bg-ink px-2 py-1 text-xs font-medium text-paper disabled:opacity-30"
      >
        补上
      </button>
    </form>
  );
}

function GroupBlock({
  g,
  dealId,
  store,
  tweaks,
  onChange,
}: {
  g: PricedGroup;
  dealId: string;
  store: Store;
  tweaks: UserTweaks;
  onChange: (t: UserTweaks) => void;
}) {
  const isChoice = g.group.pick < g.group.options.length;
  const pickedNames = g.options.filter((o) => o.picked).map((o) => o.option.name);

  const toggle = (name: string) => {
    if (!isChoice) return;
    let next: string[];
    if (g.group.pick === 1) next = [name];
    else if (pickedNames.includes(name)) return;
    else next = [...pickedNames.slice(1), name];
    onChange({ ...tweaks, picks: { ...tweaks.picks, [`${dealId}#${g.index}`]: next } });
  };

  return (
    <div className="py-3">
      <p className="mb-1.5 flex items-baseline gap-2 font-serif text-[15px] font-bold text-ink">
        {g.group.title}
        {isChoice && (
          <span className="font-sans text-xs font-normal text-ink-3">
            {g.group.options.length} 选 {g.group.pick} · 点菜名换一个试试
          </span>
        )}
      </p>
      <ul className="space-y-1">
        {g.options.map((o) => {
          const dim = isChoice && !o.picked;
          return (
            <li
              key={o.option.name}
              className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-1.5 ${
                isChoice ? 'cursor-pointer hover:bg-paper-2/70' : ''
              } ${o.picked && isChoice ? 'bg-amber-soft/50' : ''}`}
              onClick={() => toggle(o.option.name)}
            >
              {isChoice && (
                <span
                  className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
                    o.picked ? 'border-red bg-red text-white' : 'border-line-2 bg-card'
                  }`}
                  aria-hidden
                >
                  {o.picked && <Check className="size-3" strokeWidth={3} />}
                </span>
              )}
              <span className={`min-w-0 flex-1 text-[15px] ${dim ? 'text-ink-3' : 'text-ink'} ${o.isPadding ? 'line-through decoration-red/50' : ''}`}>
                {o.option.name}
                <span className="ml-1 text-xs text-ink-3">
                  ×{o.option.qty}
                  {o.option.unit ?? ''}
                </span>
                {o.matchedName && o.matchedName !== o.option.name && (
                  <span className="ml-1 text-xs text-ink-3">（菜单：{o.matchedName}）</span>
                )}
              </span>
              <SourceTag source={o.source} />
              {o.source === 'unknown' ? (
                <span onClick={(e) => e.stopPropagation()}>
                  <PriceInput
                    suggested={store.estimates?.[o.option.name] ?? null}
                    onSave={(v) => onChange(applyPriceToAll(store, tweaks, o.option.name, v))}
                  />
                </span>
              ) : (
                <span className={`num w-16 text-right text-[15px] ${dim ? 'text-ink-3' : 'text-ink'}`}>
                  {o.isPadding
                    ? typeof o.option.claimedPrice === 'number'
                      ? `标${yuan(o.option.claimedPrice)}`
                      : '¥0'
                    : yuan(o.lineValue ?? 0)}
                </span>
              )}
              {typeof o.option.claimedPrice === 'number' &&
                !o.isPadding &&
                o.source === 'menu' &&
                o.lineValue !== null &&
                o.option.claimedPrice !== o.lineValue && (
                  <span className={`w-full pl-6 text-xs ${o.option.claimedPrice > o.lineValue ? 'text-red' : 'text-green'}`}>
                    团购页标 {yuan(o.option.claimedPrice)}，菜单实价 {yuan(o.lineValue)}
                    {o.option.claimedPrice > o.lineValue ? '，标高了' : '，反而标低了'}
                  </span>
                )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function DealBreakdown({ store, audit, tweaks, onChange }: Props) {
  const d = audit.deal;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
      <div className="rounded-xl border border-line bg-card px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <PlatformBadge platform={d.platform} size="sm" />
            <h4 className="mt-1.5 font-serif text-lg font-black text-ink">{d.setName}</h4>
          </div>
          <div className="text-right text-sm text-ink-2">
            到手 <Money value={d.payPrice} className="text-xl font-bold text-ink" />
            <span className="block text-xs text-ink-3">
              原价 {yuan(d.originalPrice)}
              {d.cuts.length > 0 && ' · ' + d.cuts.map((c) => `${c.label} ${yuan(c.amount)}`).join(' · ')}
            </span>
          </div>
        </div>
        <div className="dash mt-3" />
        <div className="divide-y divide-dashed divide-line">
          {audit.groups.map((g) => (
            <GroupBlock key={g.index} g={g} dealId={d.id} store={store} tweaks={tweaks} onChange={onChange} />
          ))}
        </div>
        <div className="dash mb-3" />
        <dl className="grid grid-cols-2 gap-y-1 text-sm">
          <dt className="text-ink-2">选中菜品按菜单价合计</dt>
          <dd className="num text-right font-semibold text-ink">{yuan(audit.realValue)}</dd>
          <dt className="text-ink-2">团购页原价</dt>
          <dd className="num text-right text-ink-2">{yuan(d.originalPrice)}</dd>
          <dt className="text-ink-2">你实际付</dt>
          <dd className="num text-right font-semibold text-ink">{yuan(d.payPrice)}</dd>
          <dt className="font-semibold text-ink">相比单点省下</dt>
          <dd
            className={`num text-right text-lg font-bold ${audit.realValue - d.payPrice >= 0 ? 'text-green' : 'text-red'}`}
          >
            {audit.unknownCount > 0 ? '待补价' : yuan(audit.realValue - d.payPrice)}
          </dd>
        </dl>
        {audit.claimedOnlyCount > 0 && (
          <p className="mt-3 rounded-md bg-paper-2/70 px-3 py-2 text-xs text-ink-2">
            有 {audit.claimedOnlyCount} 道菜小程序里没有，暂时按团购页的标价算。你知道实价的话，可以在下方“补价”里改。
          </p>
        )}
      </div>

      <div className="lg:sticky lg:top-24">
        <VerdictCard audit={audit} storeName={store.name} storeTag={store.area} />
      </div>
    </div>
  );
}
