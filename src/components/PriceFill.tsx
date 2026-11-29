import { Check, PencilLine } from 'lucide-react';
import { useState } from 'react';
import type { Store, UserTweaks } from '../types';
import { applyPriceToAll, normalizeName, priceQuestions, type PriceQuestion } from '../engine/compare';
import { yuan } from './ui';

interface Props {
  store: Store;
  tweaks: UserTweaks;
  onChange: (t: UserTweaks) => void;
  defaultCollapsed?: boolean;
}

function suggestionFor(q: PriceQuestion, store: Store): { price: number; from: string } | null {
  if (q.suggested) return { price: q.suggested, from: '团购页标价' };
  const est = store.estimates
    ? Object.entries(store.estimates).find(([n]) => normalizeName(n) === normalizeName(q.name))
    : undefined;
  if (est) return { price: est[1], from: '截图里的参考价' };
  return null;
}

function Row({ q, store, tweaks, onChange }: { q: PriceQuestion; store: Store; tweaks: UserTweaks; onChange: (t: UserTweaks) => void }) {
  const sug = suggestionFor(q, store);
  const confirmed = tweaks.prices[q.key];
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState('');

  const save = (v: number) => {
    onChange(applyPriceToAll(store, tweaks, q.name, v));
    setEditing(false);
  };

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium text-ink">{q.name}</p>
        <p className="text-xs text-ink-3">
          {typeof confirmed === 'number'
            ? `已确认 ${yuan(confirmed)} / ${q.unit ?? '份'}`
            : sug
              ? `${sug.from}：${yuan(sug.price)} / ${q.unit ?? '份'}，对吗？`
              : '小程序和团购页都没写价格'}
        </p>
      </div>

      {typeof confirmed === 'number' && !editing ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-1 rounded-full bg-green-soft px-3 py-1.5 text-sm font-medium text-green"
        >
          <Check className="size-4" aria-hidden /> {yuan(confirmed)}
        </button>
      ) : (
        <div className="flex items-center gap-2">
          {sug && !editing && (
            <button
              type="button"
              onClick={() => save(sug.price)}
              className="rounded-full bg-ink px-3 py-1.5 text-sm font-medium text-paper hover:bg-ink-2"
            >
              对，按 {yuan(sug.price)}
            </button>
          )}
          {editing || !sug ? (
            <form
              className="flex items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                const n = Number(val);
                if (n > 0) save(n);
              }}
            >
              <label className="flex items-center rounded-full border border-line-2 bg-card px-3 focus-within:border-amber">
                <span className="text-sm text-ink-3">¥</span>
                <input
                  autoFocus={editing}
                  inputMode="decimal"
                  value={val}
                  onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))}
                  placeholder="单价"
                  aria-label={`${q.name} 单价`}
                  className="num w-16 bg-transparent py-1.5 text-right outline-none"
                />
              </label>
              <button type="submit" className="rounded-full bg-red px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40" disabled={!(Number(val) > 0)}>
                确定
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1 rounded-full border border-line-2 px-3 py-1.5 text-sm text-ink-2 hover:bg-paper-2"
            >
              <PencilLine className="size-4" aria-hidden /> 不对，我来填
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/** 补价面板：小程序里查不到的菜，给一个参考价让用户点“对”，或者自己填。 */
export function PriceFill({ store, tweaks, onChange, defaultCollapsed = false }: Props) {
  const all = priceQuestions(store, tweaks);
  const [expanded, setExpanded] = useState(!defaultCollapsed);
  if (!all.length) return null;
  const open = all.filter((q) => typeof tweaks.prices[q.key] !== 'number').length;

  return (
    <div className="rounded-xl border border-amber/50 bg-amber-soft/40 px-4 py-4 sm:px-5">
      <p className="font-serif text-lg font-bold text-ink">
        {open > 0 ? `还有 ${open} 道菜，小程序里查不到单点价` : '查不到的菜都补好价了'}
      </p>
      <p className="mt-1 text-sm text-ink-2">
        这些多半是“套餐专供菜”。确认或填一个你认可的价格，所有套餐里的同名菜会一起更新，结论马上重算。
      </p>
      {expanded ? (
        <ul className="mt-2 divide-y divide-dashed divide-line-2">
          {all.map((q) => (
            <Row key={q.key} q={q} store={store} tweaks={tweaks} onChange={onChange} />
          ))}
        </ul>
      ) : (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-3 rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink-2"
        >
          逐个确认这 {all.length} 道菜的价格
        </button>
      )}
    </div>
  );
}
