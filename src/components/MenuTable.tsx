import { AlertCircle, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { MenuDish } from '../types';
import { parseMenuText, type MenuTextError } from '../engine/menuText';

interface Props {
  dishes: MenuDish[];
  onChange: (dishes: MenuDish[]) => void;
  /** 没有上传小程序菜单时默认展开 */
  defaultExpanded?: boolean;
}

interface Row {
  id: string;
  name: string;
  price: string;
}

let rowSeq = 0;
const nextRowId = () => `menu-row-${++rowSeq}`;

const PLACEHOLDER = `精品酥不腻烤鸭(半只) 119
鸭饼，12
宫保鸡丁：¥35
酸梅汤 15元`;

function toRow(dish: MenuDish): Row {
  return { id: nextRowId(), name: dish.name, price: String(dish.price) };
}

function validDishes(rows: Row[]): MenuDish[] {
  return rows
    .map((r) => ({ name: r.name.trim(), price: Number(r.price) }))
    .filter((r) => r.name !== '' && Number.isFinite(r.price) && r.price > 0)
    .map((r) => ({ ...r, manual: true }));
}

export function MenuTable({ dishes, onChange, defaultExpanded = false }: Props) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<MenuTextError[]>([]);
  const [rows, setRows] = useState<Row[]>(() => dishes.map(toRow));

  const commit = (next: Row[]) => {
    setRows(next);
    onChange(validDishes(next));
  };

  const update = (id: string, patch: Partial<Row>) => {
    commit(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const parse = () => {
    const result = parseMenuText(text);
    setErrors(result.errors);
    if (result.dishes.length) commit(result.dishes.map(toRow));
  };

  const clear = () => {
    setText('');
    setErrors([]);
    commit([]);
  };

  const filled = validDishes(rows).length;

  return (
    <div className="rounded-xl border border-line bg-card">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span>
          <span className="font-serif text-[15px] font-bold text-ink">没有小程序菜单？手动录入菜价表</span>
          <span className="mt-0.5 block text-xs text-ink-3">
            每行一道菜，菜名和价格用空格、逗号或冒号隔开，例如“宫保鸡丁：¥35”。
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {filled > 0 && (
            <span className="rounded-full bg-amber-soft px-2 py-0.5 text-xs font-medium text-[#8a5a12]">已录入 {filled} 道</span>
          )}
          <ChevronDown className={`size-5 text-ink-3 transition ${expanded ? 'rotate-180' : ''}`} aria-hidden />
        </span>
      </button>

      {expanded && (
        <div className="border-t border-line px-4 py-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={PLACEHOLDER}
            rows={5}
            spellCheck={false}
            aria-label="手动菜价文本"
            className="w-full resize-y rounded-lg border border-line bg-paper-2/40 px-3 py-2 text-sm text-ink placeholder:text-ink-3"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={parse}
              disabled={!text.trim()}
              className="rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-paper hover:bg-ink-2 disabled:opacity-40"
            >
              解析
            </button>
            <button type="button" onClick={clear} className="text-sm text-ink-2 hover:text-ink">
              清空
            </button>
            <span className="text-xs text-ink-3">解析后可以逐行改价格或删掉</span>
          </div>

          {errors.length > 0 && (
            <div className="mt-3 rounded-lg bg-red-soft/70 px-3 py-2 text-sm text-red-deep">
              <p className="flex items-center gap-1.5 font-medium">
                <AlertCircle className="size-4 shrink-0" aria-hidden />
                {errors.length} 行没认出来，请改成“菜名 价格”
              </p>
              <ul className="mt-1 space-y-0.5">
                {errors.map((e) => (
                  <li key={`${e.line}-${e.text}`} className="break-all text-xs">
                    第 {e.line} 行：{e.text}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {rows.length > 0 && (
            <div className="mt-3 overflow-hidden rounded-lg border border-line">
              <table className="w-full table-fixed border-collapse text-sm">
                <colgroup>
                  <col />
                  <col className="w-24" />
                  <col className="w-9" />
                </colgroup>
                <thead>
                  <tr className="bg-paper-2/70 text-xs text-ink-3">
                    <th className="px-2 py-1 text-left font-medium">菜名</th>
                    <th className="px-2 py-1 text-right font-medium">价格</th>
                    <th className="px-1 py-1">
                      <span className="sr-only">删除</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t border-line">
                      <td className="px-2 py-1">
                        <input
                          value={r.name}
                          onChange={(e) => update(r.id, { name: e.target.value })}
                          aria-label="菜名"
                          className="w-full min-w-0 bg-transparent text-ink outline-none"
                        />
                      </td>
                      <td className="px-2 py-1">
                        <label className="flex items-center justify-end gap-0.5 rounded border border-line bg-paper-2/40 px-1.5">
                          <span className="text-xs text-ink-3">¥</span>
                          <input
                            inputMode="decimal"
                            value={r.price}
                            onChange={(e) => update(r.id, { price: e.target.value.replace(/[^\d.]/g, '') })}
                            aria-label={`${r.name || '这一行'}的价格`}
                            className="num w-full min-w-0 bg-transparent py-0.5 text-right outline-none"
                          />
                        </label>
                      </td>
                      <td className="px-1 text-center">
                        <button
                          type="button"
                          aria-label={`删除 ${r.name || '这一行'}`}
                          onClick={() => commit(rows.filter((x) => x.id !== r.id))}
                          className="text-ink-3 hover:text-red"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <button
            type="button"
            onClick={() => commit([...rows, { id: nextRowId(), name: '', price: '' }])}
            className="mt-2 inline-flex items-center gap-1 rounded-full border border-dashed border-line-2 px-3 py-1.5 text-sm text-ink-2 hover:border-ink hover:text-ink"
          >
            <Plus className="size-4" aria-hidden /> 加一行
          </button>
        </div>
      )}
    </div>
  );
}
