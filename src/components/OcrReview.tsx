import { AlertTriangle, ChevronDown, X } from 'lucide-react';
import { useState } from 'react';
import type { ScreenshotResult, UploadItem } from '../services/upload';

const KIND_LABEL = { deal: '团购页', menu: '小程序菜单', store: '店铺页', other: '没认出来' } as const;

type Deal = NonNullable<ScreenshotResult['deal']>;

function NumInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-ink-2">
      {label}
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(Number(e.target.value))}
        className="num w-full min-w-0 rounded-lg border border-line bg-card px-2 py-1.5 text-base text-ink"
      />
    </label>
  );
}

function DealFields({ deal, onChange }: { deal: Deal; onChange: (d: Deal) => void }) {
  const set = (patch: Partial<Deal>) => onChange({ ...deal, ...patch });
  return (
    <div className="space-y-3">
      <label className="flex flex-col gap-1 text-xs text-ink-2">
        套餐名
        <input
          value={deal.setName}
          onChange={(e) => set({ setName: e.target.value })}
          className="w-full rounded-lg border border-line bg-card px-2 py-1.5 text-base text-ink"
        />
      </label>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <NumInput label="到手价" value={deal.payPrice} onChange={(n) => set({ payPrice: n })} />
        <NumInput label="原价（零售价）" value={deal.originalPrice} onChange={(n) => set({ originalPrice: n })} />
        <NumInput label="最少几人" value={deal.servingsMin} onChange={(n) => set({ servingsMin: Math.max(1, Math.round(n)), servingsMax: Math.max(deal.servingsMax, Math.round(n)) })} />
        <NumInput label="最多几人" value={deal.servingsMax} onChange={(n) => set({ servingsMax: Math.max(deal.servingsMin, Math.round(n)) })} />
      </div>
      <ul className="space-y-1.5 text-sm">
        {deal.groups.map((g, gi) => (
          <li key={gi} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="font-semibold text-ink">
              {g.title}
              <span className="ml-1 text-xs font-normal text-ink-3">{g.pick < g.options.length ? `${g.options.length}选${g.pick}` : '全给'}</span>
            </span>
            {g.options.map((o, oi) => (
              <span key={oi} className="inline-flex items-center gap-1 rounded-full bg-paper-2 py-0.5 pr-1 pl-2 text-xs text-ink-2">
                {o.name}
                {o.qty > 1 && <span className="text-ink-3">×{o.qty}</span>}
                {o.claimedPrice ? <span className="num text-ink-3">¥{o.claimedPrice}</span> : null}
                <button
                  type="button"
                  aria-label={`删掉 ${o.name}`}
                  className="rounded-full p-0.5 text-ink-3 hover:bg-paper-3 hover:text-red"
                  onClick={() => {
                    const groups = deal.groups
                      .map((x, i) => {
                        if (i !== gi) return x;
                        const options = x.options.filter((_, j) => j !== oi);
                        return { ...x, options, pick: Math.min(x.pick, options.length) };
                      })
                      .filter((x) => x.options.length > 0);
                    set({ groups });
                  }}
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

function MenuFields({ menu, onChange }: { menu: ScreenshotResult['menu']; onChange: (m: ScreenshotResult['menu']) => void }) {
  return (
    <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      {menu.map((m, i) => (
        <li key={i} className="flex items-center gap-2 rounded-lg bg-paper-2 px-2 py-1 text-sm">
          <input
            aria-label="菜名"
            value={m.name}
            onChange={(e) => onChange(menu.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
            className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 text-ink focus:border-line focus:bg-card"
          />
          <span className="text-ink-3">¥</span>
          <input
            aria-label="单价"
            type="number"
            inputMode="decimal"
            value={m.price}
            onChange={(e) => onChange(menu.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))}
            className="num w-16 rounded border border-line bg-card px-1 text-right text-ink"
          />
          {m.isFrom && <span className="text-xs text-ink-3">起</span>}
          <button
            type="button"
            aria-label={`删掉 ${m.name}`}
            className="rounded-full p-1 text-ink-3 hover:bg-paper-3 hover:text-red"
            onClick={() => onChange(menu.filter((_, j) => j !== i))}
          >
            <X className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** 本地识别完以后，让用户看一眼、改一改识别结果（OCR 难免认错字） */
export function OcrReview({
  items,
  onChange,
  defaultOpen,
}: {
  items: UploadItem[];
  onChange: (id: string, patch: Partial<UploadItem>) => void;
  /** 不传时：有要核对的地方就默认展开 */
  defaultOpen?: boolean;
}) {
  const done = items.filter((i) => i.status === 'done' && i.result);
  const warnCount = done.reduce((n, i) => n + (i.warnings?.length ?? 0), 0);
  const [open, setOpen] = useState(defaultOpen ?? warnCount > 0);
  if (!done.length) return null;

  return (
    <section className="mb-6 rounded-2xl border border-line bg-card">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="font-serif font-bold text-ink">核对识别结果</span>
        {warnCount > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2 py-0.5 text-xs text-ink">
            <AlertTriangle className="size-3.5 text-amber" aria-hidden />
            {warnCount} 处要你看一眼
          </span>
        ) : (
          <span className="text-xs text-ink-3">认错了可以直接改，下面的结论会跟着变</span>
        )}
        <ChevronDown className={`ml-auto size-5 shrink-0 text-ink-3 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <ol className="divide-y divide-line border-t border-line">
          {done.map((it) => {
            const r = it.result!;
            const setResult = (patch: Partial<ScreenshotResult>) => onChange(it.id, { result: { ...r, ...patch } });
            return (
              <li key={it.id} className="flex gap-3 px-4 py-4">
                <img src={it.preview} alt="" className="hidden h-24 w-14 shrink-0 rounded border border-line object-cover object-top sm:block" />
                <div className="min-w-0 flex-1 space-y-3">
                  <p className="text-sm text-ink-2">
                    <span className="font-semibold text-ink">{KIND_LABEL[r.kind]}</span>
                    <span className="ml-2 break-all text-ink-3">{it.file.name}</span>
                  </p>
                  {it.warnings && it.warnings.length > 0 && (
                    <ul className="space-y-1 rounded-lg bg-amber-soft px-3 py-2 text-sm text-ink">
                      {it.warnings.map((w) => (
                        <li key={w} className="flex gap-1.5">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden />
                          {w}
                        </li>
                      ))}
                    </ul>
                  )}
                  {r.kind === 'deal' && r.deal && <DealFields deal={r.deal} onChange={(deal) => setResult({ deal })} />}
                  {r.kind === 'menu' && <MenuFields menu={r.menu} onChange={(menu) => setResult({ menu })} />}
                  {(r.kind === 'store' || r.kind === 'other') && (
                    <p className="text-sm text-ink-3">这张图里没有可用的套餐内容或菜价，不参与计算。</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
