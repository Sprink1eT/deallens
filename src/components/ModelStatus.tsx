import { AlertCircle, Check, Download, Lock, RotateCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getModelState, MODEL_MB, subscribeModelState, warmupOcr, type ModelState } from '../ocr/client';
import { LogoMark } from './brand/Logo';

export function useModelState(): ModelState {
  const [s, setS] = useState(getModelState);
  useEffect(() => subscribeModelState(setS), []);
  return s;
}

const start = () => warmupOcr().catch(() => undefined);

/** 环形进度，中间放品牌标志 */
function Ring({ pct, spinning }: { pct: number; spinning: boolean }) {
  const r = 27;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative flex size-[68px] shrink-0 items-center justify-center">
      <svg viewBox="0 0 64 64" className={`absolute inset-0 size-full -rotate-90 ${spinning ? 'animate-spin [animation-duration:1.6s]' : ''}`} aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--color-paper-3)" strokeWidth="4" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="url(#ring-grad)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={spinning ? c * 0.72 : c * (1 - pct / 100)}
          style={{ transition: 'stroke-dashoffset 0.35s ease-out' }}
        />
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-amber)" />
            <stop offset="1" stopColor="var(--color-red)" />
          </linearGradient>
        </defs>
      </svg>
      <LogoMark size={38} className="rounded-[9px]" />
    </span>
  );
}

const STEPS = ['下载模型', '启动引擎', '可以识别'] as const;

function Steps({ at }: { at: 0 | 1 | 2 }) {
  return (
    <ol className="mt-3 flex items-center gap-1.5 text-[11px] sm:text-xs" aria-label="准备进度">
      {STEPS.map((label, i) => {
        const done = i < at;
        const cur = i === at;
        return (
          <li key={label} className="flex items-center gap-1.5">
            {i > 0 && <span className={`h-px w-3 sm:w-5 ${done || cur ? 'bg-amber' : 'bg-line-2'}`} aria-hidden />}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                done ? 'bg-green-soft text-green' : cur ? 'bg-amber-soft text-[#8a5a12]' : 'bg-paper-2 text-ink-3'
              }`}
            >
              {done ? <Check className="size-3" aria-hidden /> : <span className="num">{i + 1}</span>}
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** 识别模型的状态：未下载 / 下载中（环形 + 进度条 + 剩余时间）/ 启动中 / 就绪 / 出错 */
export function ModelStatus({ className = '' }: { className?: string }) {
  const s = useModelState();
  const t0 = useRef<{ t: number; done: number } | null>(null);
  const [eta, setEta] = useState<number | null>(null);

  useEffect(() => {
    if (s.status !== 'loading' || s.total <= 1) {
      if (s.status !== 'loading') t0.current = null;
      return;
    }
    const now = performance.now();
    if (!t0.current) t0.current = { t: now, done: s.done };
    const dt = (now - t0.current.t) / 1000;
    const got = s.done - t0.current.done;
    if (dt > 0.8 && got > 0) setEta(Math.max(1, Math.round((s.total - s.done) / (got / dt))));
  }, [s]);

  if (s.status === 'ready')
    return (
      <p className={`flex items-center gap-2 text-sm text-green ${className}`} role="status">
        <span className="flex size-5 items-center justify-center rounded-full bg-green text-paper">
          <Check className="size-3.5" aria-hidden />
        </span>
        识别引擎已就绪 · 模型已存在这台设备上，下次打开不用再下载
      </p>
    );

  if (s.status === 'error')
    return (
      <div className={`flex flex-wrap items-center gap-2 rounded-xl bg-red-soft px-3.5 py-2.5 text-sm text-red-deep ${className}`} role="alert">
        <AlertCircle className="size-4 shrink-0" aria-hidden />
        识别模型没下载下来：{s.message}
        <button type="button" onClick={start} className="inline-flex items-center gap-1 font-semibold underline underline-offset-2">
          <RotateCw className="size-3.5" aria-hidden /> 重试
        </button>
      </div>
    );

  if (s.status === 'idle')
    return (
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2 ${className}`}>
        <LogoMark size={20} />
        <span>第一次识别要先下载约 {MODEL_MB}MB 的识别模型，只下载一次</span>
        <button type="button" onClick={start} className="inline-flex items-center gap-1 font-semibold text-red hover:text-red-deep">
          <Download className="size-4" aria-hidden /> 现在预载
        </button>
      </div>
    );

  const pct = s.total > 1 ? Math.min(100, (s.done / s.total) * 100) : 0;
  const starting = pct >= 99.9;
  const mb = (s.total > 1 ? (s.done / s.total) * MODEL_MB : 0).toFixed(1);

  return (
    <div className={`overflow-hidden rounded-2xl border border-line bg-card shadow-card ${className}`} role="status" aria-live="polite">
      <div className="flex items-center gap-4 p-4">
        <Ring pct={pct} spinning={starting} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-serif text-base font-bold text-ink sm:text-lg">{starting ? '正在启动识别引擎' : '正在准备识别引擎'}</p>
            <p className="num shrink-0 text-xl font-bold text-ink">
              {Math.floor(pct)}
              <span className="text-sm text-ink-3">%</span>
            </p>
          </div>
          <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-paper-3">
            <div
              className="progress-fill absolute inset-y-0 left-0 rounded-full"
              style={{ width: `${Math.max(pct, 2)}%`, transition: 'width 0.35s ease-out' }}
            />
            {/* 检测模型 / 识别模型的分界 */}
            <span className="absolute inset-y-0 w-px bg-card/80" style={{ left: '32%' }} aria-hidden />
          </div>
          <div className="mt-1.5 flex justify-between gap-2 text-xs text-ink-3">
            <span className="num">
              {starting ? '模型已下载，正在载入内存' : `${mb} / ${MODEL_MB} MB · 文字检测 + 文字识别两个小模型`}
            </span>
            {!starting && eta !== null && <span className="num shrink-0">还要约 {eta} 秒</span>}
          </div>
          <Steps at={starting ? 1 : 0} />
        </div>
      </div>
      <p className="flex items-center gap-1.5 border-t border-dashed border-line bg-paper/60 px-4 py-2 text-xs text-ink-2">
        <Lock className="size-3.5 shrink-0 text-green" aria-hidden />
        只在第一次下载。模型在你的浏览器里运行，截图不会离开这台设备。
      </p>
    </div>
  );
}
