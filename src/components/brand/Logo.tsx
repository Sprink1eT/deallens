import { useId } from 'react';

/**
 * 团购照妖镜 · 品牌标志
 * 朱红印章底 + 放大镜（镜片里是 ¥，镜柄出血到右下角）+ 琥珀色镜面高光。
 * 几何与 public/brand/*.svg、public/favicon.svg 完全一致，改动时三处一起改（见 docs/brand/BRAND.md）。
 */
export type MarkTone = 'red' | 'board' | 'ink';

const TONES: Record<MarkTone, { bg: string; fg: string }> = {
  red: { bg: '#B8321F', fg: '#FBF3E4' },
  board: { bg: '#2B211B', fg: '#F6E7C8' },
  ink: { bg: '#2A1A10', fg: '#FBF3E4' },
};
const GLINT = '#E9B66A';

export function LogoMark({ size = 32, tone = 'red', className = '', title }: { size?: number; tone?: MarkTone; className?: string; title?: string }) {
  const id = useId();
  const { bg, fg } = TONES[tone];
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <clipPath id={id}>
          <rect width="64" height="64" rx="14" />
        </clipPath>
      </defs>
      <rect width="64" height="64" rx="14" fill={bg} />
      <g clipPath={`url(#${id})`}>
        <circle cx="27" cy="27" r="14.5" fill="none" stroke={fg} strokeWidth="5.2" />
        <path d="M37.6 37.6 L66 66" stroke={fg} strokeWidth="8" />
        <path d="M17.3 22.6 A10.6 10.6 0 0 1 22.6 17.3" fill="none" stroke={GLINT} strokeWidth="2.6" strokeLinecap="round" />
        <path
          transform="translate(28 28.3) scale(.86) translate(-28 -28.3)"
          d="M23.4 21.2 L28 27 L32.6 21.2 M28 27 V35.4 M23.8 28.4 H32.2 M23.8 31.8 H32.2"
          fill="none"
          stroke={fg}
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/** 横版组合：标志 + 中文字标 + 英文副标 */
export function Wordmark({
  size = 32,
  tone = 'red',
  onDark = false,
  sub = true,
  className = '',
}: {
  size?: number;
  tone?: MarkTone;
  onDark?: boolean;
  sub?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-[0.32em] ${className}`} style={{ fontSize: size }}>
      <LogoMark size={size} tone={tone} />
      <span className="flex flex-col leading-none">
        <span
          className={`whitespace-nowrap font-serif font-black tracking-[0.04em] ${onDark ? 'text-board-ink' : 'text-ink'}`}
          style={{ fontSize: size * 0.56 }}
        >
          团购照妖镜
        </span>
        {sub && (
          <span
            className={`mt-[0.18em] font-serif font-bold tracking-[0.32em] ${onDark ? 'text-[#c9a77a]' : 'text-ink-3'}`}
            style={{ fontSize: size * 0.2 }}
          >
            DEALLENS
          </span>
        )}
      </span>
    </span>
  );
}
