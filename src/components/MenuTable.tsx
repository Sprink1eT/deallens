import { useState } from 'react';
import { AlertCircle, Check, Plus, Trash2 } from 'lucide-react';
import type { MenuDish } from '../types';
import { parseMenuText } from '../engine/parseMenuText';
import { yuan } from './ui';

interface Props {
  /** 已录入的菜价；变化时通知父组件 */
  dishes: MenuDish[];
  onChange: (dishes: MenuDish[]) => void;
  defaultCollapsed?: boolean;
}

const SAMPLE = `精品酥不腻烤鸭(半只) 119
鸭饼，12
宫保鸡丁：¥35
酸梅汤 15元`;

/** 手动录入菜价表：没有小程序菜单时，把菜价打成文字当作菜单用。 */
export function MenuTable({ dishes, onChange, defaultCollapsed = true }: Props) {
  const [expanded, setExpanded] = useState(!defaultCollapsed);
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<{ line: number; text: string }[]>([]);
  const [hint, setHint] = useState('');

  const parse = () => {
    const result = parseMenuText(text);
    setErrors(result.errors);
    onChange(result.dishes);
    setHint(result.dishes.length ? `已录入 ${result.dishes.length} 道菜，同名的以最后一行价格为准。` : '没解析出菜价，检查一下格式。');
  };

  const update = (i: number, patch: Partial<MenuDish>) =>
    onChange(dishes.map((d, idx) => (idx === i ? { ...d, ...patch } : d)));
  const remove = (i: number) => {
    onChange(dishes.filter((_, idx) => idx !== i));
    setHint('');
  };
  const add = () => {
    onChange([...dishes, { name: '', price: 0, isManual: true }]);
    setHint('');
  };

  return (
    <div className="rounded-xl border border-line bg-card px-4 py-4 sm:px-5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span>
          <span className="block font-serif text-base font-bold text-ink">没有小程序菜单？手动录入菜价表</span>
          <span className="mt-0.5 block text-xs text-ink-3">
            {dishes.length ? `已录入 ${dishes.length} 道 · 点开可修改` : '每行一道菜，菜名后跟价格'}
          </span>
        </span>
        <span className="shrink-0 rounded-full border border-line-2 px-2.5 py-1 text-xs text-ink-2">
          {expanded ? '收起' : '展开'}
        </span>
      </button>

      {expanded && (
        <div className="mt-4">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder={SAMPLE}
            aria-label="手动录入菜价"
            className="w-full resize-y rounded-lg border border-line-2 bg-paper-2/60 px-3 py-2 text-sm leading-relaxed text-ink outline-none focus:border-amber"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={parse}
              disabled={!text.trim()}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-paper hover:bg-ink-2 disabled:opacity-40"
            >
              <Check className="size-4" aria-hidden /> 解析
            </button>
            <button
              type="button"
              onClick={() => setText(SAMPLE)}
              className="text-xs text-ink-3 underline decoration-line-2 underline-offset-2 hover:text-ink-2"
            >
              填入示例
            </button>
          </div>

          {hint && <p className="mt-2 text-xs text-ink-2">{hint}</p>}

          {errors.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-lg bg-red-soft/60 px-3 py-2">
              {errors.map((e) => (
                <li key={e.line} className="flex items-start gap-1.5 text-xs text-red-deep">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  第 {e.line} 行没认出价格：{e.text}
                </li>
              ))}
            </ul>
          )}

          {dishes.length > 0 && (
            <div className="mt-4 space-y-1.5">
              {dishes.map((d, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    value={d.name}
                    onChange={(e) => update(i, { name: e.target.value })}
                    aria-label={`第 ${i + 1} 道菜菜名`}
                    placeholder="菜名"
                    className="min-w-0 flex-1 rounded-md border border-line-2 bg-card px-2 py-1.5 text-sm text-ink outline-none focus:border-amber"
                  />
                  <label className="flex shrink-0 items-center rounded-md border border-line-2 bg-card px-2 focus-within:border-amber">
                    <span className="text-xs text-ink-3">¥</span>
                    <input
                      inputMode="decimal"
                      value={d.price || ''}
                      onChange={(e) => update(i, { price: Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })}
                      aria-label={`${d.name || `第 ${i + 1} 道菜`} 价格`}
                      placeholder="0"
                      className="num w-14 bg-transparent py-1.5 text-right text-sm text-ink outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    aria-label={`删除 ${d.name || `第 ${i + 1} 道菜`}`}
                    className="shrink-0 rounded-md p-1.5 text-ink-3 hover:bg-red-soft hover:text-red"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={add}
                className="mt-1 inline-flex items-center gap-1 text-xs text-ink-2 hover:text-ink"
              >
                <Plus className="size-3.5" aria-hidden /> 加一行
              </button>
              <p className="pt-1 text-[11px] text-ink-3">共 {dishes.length} 道 · {yuan(dishes.reduce((s, d) => s + (d.price || 0), 0))}，同名以最后一行价格为准</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
