import { AlertCircle, CheckCircle2, ImagePlus, Loader2, RotateCcw, ScanLine, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MenuDish, Platform, UserTweaks } from '../types';
import { PLATFORMS, PLATFORM_META } from '../types';
import { analyzeFileLocal, buildStoreFromUploads, MAX_FILES, runWithLimit, type UploadItem } from '../services/upload';
import { normalizeName } from '../engine/compare';
import { warmupOcr } from '../ocr/client';
import { loadSampleFiles, SAMPLE_SHOTS, SAMPLE_STORE } from '../data/samples';
import { MenuTable } from './MenuTable';
import { ModelStatus } from './ModelStatus';
import { OcrReview } from './OcrReview';
import { StoreReport } from './StoreReport';

const KIND_LABEL = { deal: '团购页', menu: '小程序菜单', store: '店铺页', other: '没认出来' } as const;

export function UploadStudio({ autoSample = false }: { autoSample?: boolean }) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [running, setRunning] = useState(false);
  const [tweaks, setTweaks] = useState<UserTweaks>({ picks: {}, prices: {} });
  const [manualMenu, setManualMenu] = useState<MenuDish[]>([]);
  const [notice, setNotice] = useState('');
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [isSample, setIsSample] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const toItems = (files: File[]): UploadItem[] =>
    files.map((file, i) => ({ id: `${Date.now()}-${i}`, file, preview: URL.createObjectURL(file), status: 'waiting' as const }));

  /** 没有截图的人（比如评委）一键用示例截图（喜茶）走完整流程 */
  const trySamples = async () => {
    setLoadingSamples(true);
    setNotice('');
    warmupOcr().catch(() => undefined);
    try {
      const files = await loadSampleFiles();
      items.forEach((x) => URL.revokeObjectURL(x.preview));
      const next = toItems(files);
      setItems(next);
      setManualMenu([]);
      setIsSample(true);
      setLoadingSamples(false);
      await run(next);
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : '示例截图加载失败');
      setLoadingSamples(false);
    }
  };

  // 从展示页“用示例直接体验”进来时，自动开始
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoSample || autoStarted.current) return;
    autoStarted.current = true;
    void trySamples();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSample]);

  const addFiles = (files: FileList | File[]) => {
    const imgs = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (isSample) {
      items.forEach((x) => URL.revokeObjectURL(x.preview));
      setItems([]);
      setIsSample(false);
    }
    const room = MAX_FILES - (isSample ? 0 : items.length);
    if (imgs.length > room) setNotice(`最多 ${MAX_FILES} 张，多出来的 ${imgs.length - room} 张没有加进来。`);
    else setNotice('');
    const next = toItems(imgs.slice(0, Math.max(0, room)));
    setItems((prev) => [...prev, ...next]);
    // 选好图就开始在后台下载识别模型，点“开始识别”时少等一会儿
    if (next.length) warmupOcr().catch(() => undefined);
  };

  const update = (id: string, patch: Partial<UploadItem>) =>
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const run = async (list: UploadItem[] = items) => {
    setRunning(true);
    setStartedAt(Date.now());
    setTweaks({ picks: {}, prices: {} });
    const todo = list.filter((i) => i.status !== 'done');
    // 本地识别一张一张来（识别本身已经用了多线程）
    await runWithLimit(todo, 1, async (item) => {
      update(item.id, { status: 'reading', message: undefined, progress: '准备中' });
      try {
        const { result, warnings } = await analyzeFileLocal(item.file, (progress) => update(item.id, { progress }));
        update(item.id, { status: 'done', result, warnings, progress: undefined });
      } catch (e) {
        update(item.id, { status: 'failed', message: e instanceof Error ? e.message : '识别失败' });
      }
    });
    setRunning(false);
  };

  const store = useMemo(() => {
    const base = buildStoreFromUploads(items);
    const manual = manualMenu.filter((d) => d.name.trim() && d.price > 0);
    if (!manual.length) return base;
    // 同名（归一化后）以手动录入为准，覆盖 OCR 认出的菜价
    const manualKeys = new Set(manual.map((d) => normalizeName(d.name)));
    const fromOcr = base.menu.filter((d) => !manualKeys.has(normalizeName(d.name)));
    return { ...base, menu: [...fromOcr, ...manual] };
  }, [items, manualMenu]);
  const ocrMenuCount = items.reduce((n, it) => n + (it.status === 'done' && it.result?.kind === 'menu' ? it.result.menu.length : 0), 0);
  const doneCount = items.filter((i) => i.status === 'done').length;
  const failed = items.filter((i) => i.status === 'failed');
  const dealCount = store.deals.length;
  const manualCount = store.menu.filter((d) => d.isManual).length;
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
              截图在你的浏览器里本地识别，不会上传。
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

        {items.length === 0 && (
          <div className="mt-4 flex flex-col items-center gap-2 border-t border-dashed border-line-2 pt-4 sm:flex-row sm:justify-between">
            <p className="text-sm text-ink-2">手边没有团购截图？用一家喜茶的 {SAMPLE_SHOTS.length} 张真实截图（美团、抖音团购页 + 小程序菜单）走一遍完整流程。</p>
            <button
              type="button"
              onClick={trySamples}
              disabled={loadingSamples || running}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full border-2 border-red px-5 py-2.5 font-semibold text-red transition hover:bg-red hover:text-[#fff6e6] disabled:opacity-50 sm:w-auto"
            >
              {loadingSamples ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
              {loadingSamples ? '正在取示例截图…' : '用示例截图试试'}
            </button>
          </div>
        )}

        <ModelStatus className="mt-4" />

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
                        onClick={() => {
                          URL.revokeObjectURL(it.preview);
                          setItems((p) => p.filter((x) => x.id !== it.id));
                        }}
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
                      it.progress || '正在认字…'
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
                onClick={() => run()}
                disabled={running || !pending}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-red px-6 py-3 font-semibold text-[#fff6e6] shadow-lift transition hover:bg-red-deep disabled:opacity-40"
              >
                {running ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ScanLine className="size-5" aria-hidden />}
                {running
                  ? `正在本地识别 ${doneCount}/${items.length}，团购页约 5 秒、长菜单约 20 秒`
                  : failed.length ? `重试失败的 ${failed.length} 张` : `开始识别 ${items.length} 张`}
              </button>
              {!running && (
                <button
                  type="button"
                  onClick={() => {
                    items.forEach((x) => URL.revokeObjectURL(x.preview));
                    setItems([]);
                    setTweaks({ picks: {}, prices: {} });
                    setManualMenu([]);
                    setIsSample(false);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 text-sm text-ink-2 hover:text-ink"
                >
                  <RotateCcw className="size-4" aria-hidden /> 清空重来
                </button>
              )}
            </div>
            {isSample && (
              <p className="mt-3 text-xs text-ink-3">
                正在用示例截图（{SAMPLE_STORE}：{SAMPLE_SHOTS.map((x) => x.label).join('、')}）。识别完可以直接改价、换选法；想照自己的团购，点“选择截图”即可替换。
              </p>
            )}
            {running && startedAt > 0 && <Elapsed since={startedAt} />}
          </>
        )}
      </div>

      {doneCount > 0 && !running && (
        <div ref={resultRef} className="mt-8 scroll-mt-20">
          <div className="mb-5 flex flex-wrap items-center gap-2 text-sm text-ink-2">
            <span className="font-serif text-xl font-black text-ink">{store.name}</span>
            <span>
              认出 {dealCount} 个团购套餐{ocrMenuCount > 0 ? `、${ocrMenuCount} 道小程序菜` : '，没有小程序菜单'}
              {manualCount > 0 && `，手动录入 ${manualCount} 道`}
            </span>
          </div>
          <OcrReview items={items} onChange={update} defaultOpen={isSample ? false : undefined} />
          <div className="mb-4">
            <MenuTable dishes={manualMenu} onChange={setManualMenu} defaultCollapsed={ocrMenuCount > 0} />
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

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <p className="mt-2 text-xs text-ink-3" aria-live="off">
      已用 <span className="num">{Math.round((now - since) / 1000)}</span> 秒 · 识别全部在你的浏览器里进行，页面别关
    </p>
  );
}
