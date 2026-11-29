import { AlertCircle, CheckCircle2, ImagePlus, Loader2, RotateCcw, ScanLine, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { MenuDish, Platform, UserTweaks } from '../types';
import { PLATFORMS, PLATFORM_META } from '../types';
import { analyzeFile, buildStoreFromUploads, MAX_FILES, runWithLimit, type UploadItem } from '../services/upload';
import { normalizeName } from '../engine/compare';
import { MenuTable } from './MenuTable';
import { StoreReport } from './StoreReport';

const KIND_LABEL = { deal: '团购页', menu: '小程序菜单', store: '店铺页', other: '没认出来' } as const;

export function UploadStudio() {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [running, setRunning] = useState(false);
  const [tweaks, setTweaks] = useState<UserTweaks>({ picks: {}, prices: {} });
  const [manualMenu, setManualMenu] = useState<MenuDish[]>([]);
  const [notice, setNotice] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = (files: FileList | File[]) => {
    const imgs = Array.from(files).filter((f) => f.type.startsWith('image/'));
    const room = MAX_FILES - items.length;
    if (imgs.length > room) setNotice(`最多 ${MAX_FILES} 张，多出来的 ${imgs.length - room} 张没有加进来。`);
    else setNotice('');
    const next = imgs.slice(0, Math.max(0, room)).map((file, i) => ({
      id: `${Date.now()}-${i}`,
      file,
      preview: URL.createObjectURL(file),
      status: 'waiting' as const,
    }));
    setItems((prev) => [...prev, ...next]);
  };

  const update = (id: string, patch: Partial<UploadItem>) =>
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const run = async () => {
    setRunning(true);
    setTweaks({ picks: {}, prices: {} });
    const todo = items.filter((i) => i.status !== 'done');
    await runWithLimit(todo, 3, async (item) => {
      update(item.id, { status: 'reading', message: undefined });
      try {
        const result = await analyzeFile(item.file);
        update(item.id, { status: 'done', result });
      } catch (e) {
        update(item.id, { status: 'failed', message: e instanceof Error ? e.message : '识别失败' });
      }
    });
    setRunning(false);
  };

  const baseStore = useMemo(() => buildStoreFromUploads(items), [items]);
  /** 手动录入的菜价并进 store.menu；同名时手动录入优先 */
  const store = useMemo(() => {
    if (!manualMenu.length) return baseStore;
    const menu = [...baseStore.menu];
    const at = new Map(menu.map((d, i) => [normalizeName(d.name) || d.name, i]));
    for (const dish of manualMenu) {
      const key = normalizeName(dish.name) || dish.name;
      const i = at.get(key);
      if (typeof i === 'number') menu[i] = dish;
      else {
        at.set(key, menu.length);
        menu.push(dish);
      }
    }
    return { ...baseStore, menu };
  }, [baseStore, manualMenu]);
  const doneCount = items.filter((i) => i.status === 'done').length;
  const failed = items.filter((i) => i.status === 'failed');
  const dealCount = store.deals.length;
  const menuCount = baseStore.menu.length;
  const hasMenuShot = items.some((i) => i.result?.kind === 'menu');
  const pending = items.some((i) => i.status === 'waiting' || i.status === 'failed');

  return (
    <div>
      <div
        className="rounded-2xl border-2 border-dashed border-line-2 bg-card/70 p-4 sm:p-6"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          addFiles(e.dataTransfer.files);
        }}
      >
        <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-red-soft text-red">
            <ImagePlus className="size-7" aria-hidden />
          </span>
          <div className="flex-1">
            <p className="font-serif text-lg font-bold text-ink">放进最多 {MAX_FILES} 张截图，长截图也行</p>
            <p className="text-sm text-ink-2">
              团购套餐详情页（美团 / 点评 / 抖音 / 抖省省）+ 商家点餐小程序的菜单页。没有小程序菜单也能算，只是要你确认几个菜价。
            </p>
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={items.length >= MAX_FILES || running}
            className="w-full shrink-0 rounded-full bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-ink-2 disabled:opacity-40 sm:w-auto"
          >
            选择截图
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {notice && <p className="mt-3 text-sm text-red">{notice}</p>}

        {items.length > 0 && (
          <>
            <ul className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
              {items.map((it) => (
                <li key={it.id} className="relative">
                  <div className="aspect-[3/5] overflow-hidden rounded-lg border border-line bg-paper-2">
                    <img src={it.preview} alt={it.file.name} className="size-full object-cover object-top" />
                  </div>
                  <div className="absolute inset-x-1 top-1 flex justify-between">
                    <span
                      className={`flex size-6 items-center justify-center rounded-full text-white shadow ${
                        it.status === 'done' ? 'bg-green' : it.status === 'failed' ? 'bg-red' : it.status === 'reading' ? 'bg-amber' : 'bg-ink/60'
                      }`}
                    >
                      {it.status === 'done' && <CheckCircle2 className="size-4" aria-label="已识别" />}
                      {it.status === 'failed' && <AlertCircle className="size-4" aria-label="识别失败" />}
                      {it.status === 'reading' && <Loader2 className="size-4 animate-spin" aria-label="识别中" />}
                      {it.status === 'waiting' && <ScanLine className="size-3.5" aria-label="待识别" />}
                    </span>
                    {!running && (
                      <button
                        type="button"
                        aria-label="移除这张"
                        onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))}
                        className="flex size-6 items-center justify-center rounded-full bg-ink/60 text-white"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="mt-1 text-[11px] leading-tight text-ink-2">
                    {it.status === 'done' && it.result ? (
                      it.result.kind === 'deal' ? (
                        <select
                          aria-label="平台"
                          className="w-full rounded border border-line bg-card px-1 py-0.5"
                          value={it.platformOverride ?? (it.result.platform && it.result.platform !== 'miniapp' ? it.result.platform : 'meituan')}
                          onChange={(e) => update(it.id, { platformOverride: e.target.value as Platform })}
                        >
                          {PLATFORMS.map((p) => (
                            <option key={p} value={p}>
                              {PLATFORM_META[p].name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        KIND_LABEL[it.result.kind]
                      )
                    ) : it.status === 'failed' ? (
                      <span className="text-red">{it.message}</span>
                    ) : it.status === 'reading' ? (
                      '正在认字…'
                    ) : (
                      '等待识别'
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={run}
                disabled={running || !pending}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-red px-6 py-3 font-semibold text-[#fff6e6] shadow-lift transition hover:bg-red-deep disabled:opacity-40"
              >
                {running ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ScanLine className="size-5" aria-hidden />}
                {running ? '正在识别，每张大约 5~10 秒' : failed.length ? `重试失败的 ${failed.length} 张` : `开始识别 ${items.length} 张`}
              </button>
              {!running && (
                <button
                  type="button"
                  onClick={() => {
                    setItems([]);
                    setTweaks({ picks: {}, prices: {} });
                    setManualMenu([]);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 text-sm text-ink-2 hover:text-ink"
                >
                  <RotateCcw className="size-4" aria-hidden /> 清空重来
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {doneCount > 0 && !running && (
        <div className="mt-8">
          <div className="mb-5 flex flex-wrap items-center gap-2 text-sm text-ink-2">
            <span className="font-serif text-xl font-black text-ink">{store.name}</span>
            <span>
              认出 {dealCount} 个团购套餐{menuCount > 0 ? `、${menuCount} 道小程序菜` : '，没有小程序菜单'}
            </span>
          </div>
          <div className="mb-5">
            <MenuTable dishes={manualMenu} onChange={setManualMenu} defaultExpanded={!hasMenuShot} />
          </div>
          {dealCount === 0 ? (
            <p className="rounded-xl border border-line bg-card px-4 py-4 text-ink-2">
              没有认出团购套餐详情页。请上传团购页里能看到“套餐内容”的那一屏，长截图最好。
            </p>
          ) : (
            <StoreReport key={store.deals.map((d) => d.id + d.platform).join()} store={store} tweaks={tweaks} onChange={setTweaks} />
          )}
        </div>
      )}
    </div>
  );
}
