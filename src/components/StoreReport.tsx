import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, X } from 'lucide-react';
import type { Platform, Store, UserTweaks } from '../types';
import { PLATFORM_META } from '../types';
import {
  auditDeal,
  compareAcrossPlatforms,
  platformsWithMultipleSets,
  rankSetsOnPlatform,
  setKeysWithMultiplePlatforms,
  storeClaims,
  syncPicksAcrossSet,
} from '../engine/compare';
import { CrossPlatform } from './CrossPlatform';
import { SetRanking } from './SetRanking';
import { DealBreakdown } from './DealBreakdown';
import { PriceFill } from './PriceFill';
import { drawReceipt } from '../utils/receipt';
import { buildShareText } from '../utils/shareText';

type Tab = 'cross' | 'sets' | 'deal';

interface Props {
  store: Store;
  tweaks: UserTweaks;
  onChange: (t: UserTweaks) => void;
  /** 补价面板默认收起（真实案例里用，避免一进来就是一长串问题） */
  priceFillCollapsed?: boolean;
}

export function StoreReport({ store, tweaks, onChange, priceFillCollapsed = false }: Props) {
  const crossKeys = useMemo(() => setKeysWithMultiplePlatforms(store), [store]);
  const setPlatforms = useMemo(() => platformsWithMultipleSets(store), [store]);
  const [tab, setTab] = useState<Tab>(crossKeys.length ? 'cross' : setPlatforms.length ? 'sets' : 'deal');
  const [crossKey, setCrossKey] = useState(crossKeys[0] ?? '');
  const [platform, setPlatform] = useState<Platform | undefined>(setPlatforms[0]);
  const [dealId, setDealId] = useState(store.deals[0]?.id ?? '');
  const panelRef = useRef<HTMLDivElement>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState<string | null>(null);
  const copyTimer = useRef<number | undefined>(undefined);

  const cross = useMemo(() => (crossKey ? compareAcrossPlatforms(store, crossKey, tweaks) : null), [store, crossKey, tweaks]);
  const ranking = useMemo(() => (platform ? rankSetsOnPlatform(store, platform, tweaks) : null), [store, platform, tweaks]);
  const selected = store.deals.find((d) => d.id === dealId) ?? store.deals[0];
  const effectiveTweaks = selected ? syncPicksAcrossSet(store, selected.setKey, tweaks) : tweaks;
  const audit = useMemo(
    () => (selected ? auditDeal(selected, store.menu, effectiveTweaks, storeClaims(store)) : null),
    [selected, store, effectiveTweaks],
  );

  const shareText = useMemo(() => {
    if (!selected || !audit) return '';
    return buildShareText({
      storeName: store.name,
      setName: selected.setName,
      audit,
      platforms: store.deals
        .filter((d) => d.setKey === selected.setKey)
        .map((d) => ({ name: PLATFORM_META[d.platform].short, pay: d.payPrice })),
      origin: window.location.origin,
    });
  }, [store, selected, audit]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const copyShare = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setManualCopy(shareText);
    }
  };

  const openDeal = (id: string) => {
    setDealId(id);
    setTab('deal');
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  /** 在“拆一单”里改了选菜，同一套餐其他平台跟着变 */
  const onBreakdownChange = (next: UserTweaks) => {
    if (!selected) return onChange(next);
    const lead = store.deals.find((d) => d.setKey === selected.setKey)!;
    if (lead.id !== selected.id) {
      const picks = { ...next.picks };
      selected.groups.forEach((_, gi) => {
        const p = next.picks[`${selected.id}#${gi}`];
        if (p) picks[`${lead.id}#${gi}`] = p;
      });
      next = { ...next, picks };
    }
    onChange(next);
  };

  if (!store.deals.length) return null;

  const tabs: { id: Tab; label: string; hint: string; show: boolean }[] = [
    { id: 'cross', label: '比平台', hint: '同一套餐 · 不同平台', show: crossKeys.length > 0 },
    { id: 'sets', label: '比套餐', hint: '同一平台 · 不同套餐', show: setPlatforms.length > 0 },
    { id: 'deal', label: '拆一单', hint: '逐项对照菜单价', show: true },
  ];

  return (
    <div ref={panelRef} className="scroll-mt-24">
      <div role="tablist" aria-label="对比方式" className="mb-5 grid grid-cols-3 gap-1 rounded-2xl border border-line bg-paper-2/70 p-1 sm:inline-grid sm:w-auto sm:grid-flow-col">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-3 py-2 text-center transition sm:px-5 ${
                tab === t.id ? 'bg-card text-ink shadow-card' : 'text-ink-2 hover:text-ink'
              }`}
            >
              <span className="block font-serif text-[15px] font-bold sm:text-base">{t.label}</span>
              <span className="hidden text-[11px] text-ink-3 sm:block">{t.hint}</span>
            </button>
          ))}
      </div>

      {tab === 'cross' && cross && (
        <div role="tabpanel">
          {crossKeys.length > 1 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {crossKeys.map((k) => (
                <button
                  key={k}
                  onClick={() => setCrossKey(k)}
                  className={`rounded-full border px-3 py-1 text-sm ${k === crossKey ? 'border-ink bg-ink text-paper' : 'border-line-2 text-ink-2'}`}
                >
                  {store.deals.find((d) => d.setKey === k)?.setName}
                </button>
              ))}
            </div>
          )}
          <CrossPlatform cmp={cross} onOpenDeal={openDeal} />
        </div>
      )}

      {tab === 'sets' && ranking && (
        <div role="tabpanel">
          {setPlatforms.length > 1 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {setPlatforms.map((p) => (
                <button
                  key={p}
                  onClick={() => setPlatform(p)}
                  className={`rounded-full border px-3 py-1 text-sm ${p === platform ? 'border-ink bg-ink text-paper' : 'border-line-2 text-ink-2'}`}
                >
                  {PLATFORM_META[p].name}
                </button>
              ))}
            </div>
          )}
          <SetRanking ranking={ranking} onOpenDeal={openDeal} />
        </div>
      )}

      {tab === 'deal' && audit && (
        <div role="tabpanel">
          <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {store.deals.map((d) => (
              <button
                key={d.id}
                onClick={() => setDealId(d.id)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${
                  d.id === selected?.id ? 'border-ink bg-ink text-paper' : 'border-line-2 bg-card text-ink-2'
                }`}
              >
                {PLATFORM_META[d.platform].short} · {d.setName.replace(/^.*·\s*/, '')}
              </button>
            ))}
          </div>
          <DealBreakdown store={store} audit={audit} tweaks={effectiveTweaks} onChange={onBreakdownChange} />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={copyShare}
              aria-live="polite"
              className="inline-flex items-center gap-2 rounded-full border-2 border-ink px-4 py-2 text-sm font-semibold text-ink hover:bg-ink hover:text-paper"
            >
              {copied ? (
                '已复制 ✓'
              ) : (
                <>
                  <Copy className="size-4" aria-hidden />
                  复制群聊文案
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setReceiptUrl(drawReceipt(audit, store).toDataURL('image/png'))}
              className="inline-flex items-center gap-2 rounded-full border-2 border-ink px-4 py-2 text-sm font-semibold text-ink hover:bg-ink hover:text-paper"
            >
              <Download className="size-4" aria-hidden />
              存一张决策小票，发到群里
            </button>
          </div>
        </div>
      )}

      <div className="mt-6">
        <PriceFill store={store} tweaks={tweaks} onChange={onChange} defaultCollapsed={priceFillCollapsed} />
      </div>

      {receiptUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="决策小票"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4"
          onClick={() => setReceiptUrl(null)}
        >
          <div className="relative max-h-full w-full max-w-sm overflow-y-auto rounded-2xl bg-paper p-4" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="关闭"
              onClick={() => setReceiptUrl(null)}
              className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-full bg-ink/70 text-white"
            >
              <X className="size-4" />
            </button>
            <img src={receiptUrl} alt="决策小票" className="w-full rounded-lg" />
            <p className="mt-3 text-center text-sm text-ink-2">手机上长按图片即可保存或转发</p>
            <a
              href={receiptUrl}
              download={`团购照妖镜-${store.name}.png`}
              className="mt-2 flex items-center justify-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper"
            >
              <Download className="size-4" aria-hidden /> 下载 PNG
            </a>
          </div>
        </div>
      )}
      {manualCopy && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="复制群聊文案"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4"
          onClick={() => setManualCopy(null)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-paper p-4" onClick={(e) => e.stopPropagation()}>
            <p className="font-serif text-lg font-bold text-ink">浏览器不让自动复制</p>
            <p className="mt-1 text-sm text-ink-2">长按下面这段文字，全选后复制，发到群里。</p>
            <textarea
              readOnly
              autoFocus
              rows={8}
              value={manualCopy}
              aria-label="群聊文案"
              onFocus={(e) => e.currentTarget.select()}
              className="mt-3 w-full resize-none rounded-lg border border-line-2 bg-card p-3 text-sm leading-relaxed text-ink"
            />
            <button
              type="button"
              onClick={() => setManualCopy(null)}
              className="mt-3 w-full rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper"
            >
              关闭
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
