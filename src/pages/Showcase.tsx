import { useMemo, useState } from 'react';
import { ArrowRight, Calculator, Camera, ClipboardCheck, ScanText, ShieldCheck, Sparkles, Smartphone } from 'lucide-react';
import { Hero, SiteHeader } from '../components/Hero';
import { StoreReport } from '../components/StoreReport';
import { Wordmark } from '../components/brand/Logo';
import { APP_HREF } from '../router';
import { Money, SectionHeading } from '../components/ui';
import { REAL_CASE, realCaseInitialTweaks } from '../data/realCase';
import { auditDeal, compareAcrossPlatforms, rankSetsOnPlatform, storeClaims } from '../engine/compare';
import type { UserTweaks } from '../types';
import { PLATFORM_META } from '../types';

function RealCase() {
  const [tweaks, setTweaks] = useState<UserTweaks>(realCaseInitialTweaks);
  const cross = useMemo(() => compareAcrossPlatforms(REAL_CASE, 'duo', tweaks), [tweaks]);
  const ranking = useMemo(() => rankSetsOnPlatform(REAL_CASE, 'dianping', tweaks), [tweaks]);
  const dealRows = cross?.rows.filter((r) => r.kind === 'deal') ?? [];
  const worst = dealRows[dealRows.length - 1];
  const platformSpread = dealRows.length ? worst.pay - dealRows[0].pay : 0;
  /** 双人餐里每组都选最便宜的菜，和默认（选最贵）差多少 */
  const pickSwing = useMemo(() => {
    const d = REAL_CASE.deals[0];
    const claims = storeClaims(REAL_CASE);
    const confirmed = realCaseInitialTweaks().prices;
    const hi = auditDeal(d, REAL_CASE.menu, { picks: {}, prices: confirmed }, claims);
    const picks: Record<string, string[]> = {};
    hi.groups.forEach((g) => {
      if (g.group.pick >= g.group.options.length) return;
      const known = g.options.filter((o) => o.lineValue !== null).sort((a, b) => a.lineValue! - b.lineValue!);
      picks[`${d.id}#${g.index}`] = known.slice(0, g.group.pick).map((o) => o.option.name);
    });
    const lo = auditDeal(d, REAL_CASE.menu, { picks, prices: confirmed }, claims);
    return Math.round((hi.realValue - lo.realValue) * 100) / 100;
  }, []);

  return (
    <section id="real" className="scroll-mt-16 pb-16 sm:pb-24">
      <div className="signboard">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          <p className="text-sm tracking-[0.3em] opacity-80">真实案例 · {REAL_CASE.area}</p>
          <h2 className="mt-2 font-serif text-[30px] leading-tight font-black sm:text-[44px]">
            {REAL_CASE.name}：4 个平台、5 个套餐，照一遍
          </h2>
          <p className="mt-3 max-w-2xl text-[15px] opacity-90 sm:text-base">
            我们实拍了这家店在美团、大众点评、抖音、抖省省上的团购页，以及它自己点餐小程序里的 {REAL_CASE.menu.length} 道菜价，
            逐项对照。{REAL_CASE.note}
          </p>
          <dl className="mt-6 grid gap-3 sm:grid-cols-3">
            {cross && worst && (
              <div className="rounded-xl bg-black/15 px-4 py-3 ring-1 ring-white/15">
                <dt className="text-xs opacity-80">同一个双人餐，平台间最大差价</dt>
                <dd className="mt-1 font-serif text-2xl font-black">
                  <Money value={platformSpread} />
                  <span className="ml-2 text-sm font-normal opacity-85">{PLATFORM_META[worst.platform!].short}最贵</span>
                </dd>
              </div>
            )}
            {ranking && (
              <div className="rounded-xl bg-black/15 px-4 py-3 ring-1 ring-white/15">
                <dt className="text-xs opacity-80">大众点评 {ranking.audits.length} 个套餐里最值</dt>
                <dd className="mt-1 font-serif text-2xl font-black">
                  {ranking.bestValue.realDiscount} 折
                  <span className="ml-2 text-sm font-normal opacity-85">{ranking.bestValue.deal.setName.replace(/^.*·\s*/, '')}</span>
                </dd>
              </div>
            )}
            <div className="rounded-xl bg-black/15 px-4 py-3 ring-1 ring-white/15">
              <dt className="text-xs opacity-80">双人餐里换个选法，价值差</dt>
              <dd className="mt-1 font-serif text-2xl font-black">
                <Money value={pickSwing} />
                <span className="ml-2 text-sm font-normal opacity-85">“3 选 1”选对菜更划算</span>
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10">
        <StoreReport store={REAL_CASE} tweaks={tweaks} onChange={setTweaks} priceFillCollapsed />
      </div>
    </section>
  );
}

const APP_POINTS = [
  { icon: Smartphone, text: '手机打开就能用，不用装 App、不用登录' },
  { icon: ShieldCheck, text: '截图在浏览器里本地识别，不上传' },
  { icon: Sparkles, text: '没有截图？一键用示例截图走完整流程' },
];

/** 展示页 → 用户版工具页的入口 */
function AppEntry() {
  return (
    <section id="mine" className="scroll-mt-16 border-t border-line py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="board relative overflow-hidden rounded-3xl px-5 py-8 sm:px-10 sm:py-12">
          <div
            className="pointer-events-none absolute -right-24 -bottom-32 size-[420px] rounded-full opacity-40 blur-3xl"
            style={{ background: 'radial-gradient(circle, #d9912b 0%, rgba(217,145,43,0) 65%)' }}
            aria-hidden
          />
          <div className="relative grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <p className="text-sm font-semibold tracking-[0.2em] text-[#e9b66a]">用户版 · 真正拿来用的那一页</p>
              <h2 className="mt-2 font-serif text-[28px] leading-tight font-black text-balance sm:text-4xl">
                下次聚餐前，把截图丢进来照一照
              </h2>
              <p className="mt-3 max-w-xl text-[15px] opacity-85 sm:text-base">
                这一页是给你看“为什么做、怎么算”的。真正用的人打开的是一个干净的工具页：传截图 → 本地识别 → 核对 → 出结论，和上面的真实案例一样比平台、比套餐、逐项拆单。
              </p>
              <ul className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
                {APP_POINTS.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2 rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
                    <Icon className="mt-0.5 size-4 shrink-0 text-[#e9b66a]" aria-hidden />
                    <span className="opacity-90">{text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-3 lg:items-stretch">
              <a
                href={APP_HREF}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-red px-6 py-4 text-lg font-semibold text-[#fff6e6] shadow-lift transition hover:bg-red-deep"
              >
                <Camera className="size-5" aria-hidden />
                打开用户版，照我的团购
                <ArrowRight className="size-5" aria-hidden />
              </a>
              <a
                href={`${APP_HREF}/demo`}
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-board-ink/70 px-6 py-3.5 font-semibold transition hover:bg-board-ink hover:text-board"
              >
                <Sparkles className="size-5" aria-hidden />
                没有截图，用示例直接体验
              </a>
              <p className="text-center text-xs opacity-60">第一次识别要下载约 31MB 模型，之后有缓存</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  {
    icon: Camera,
    title: '截图',
    text: '团购详情页 + 商家点餐小程序菜单，长截图直接传，最多 9 张。',
  },
  {
    icon: ScanText,
    title: '本地认字',
    text: '浏览器里的 OCR 小模型（PP-OCRv6）把截图读成菜名、数量和价格，截图不出你的手机。',
  },
  {
    icon: Calculator,
    title: '规则算账',
    text: '每道菜对照小程序单点价，纸巾湿巾算凑数，查不到的菜请你确认价格。',
  },
  {
    icon: ClipboardCheck,
    title: '给结论',
    text: '真实折扣、平台差价、套餐人均，一张小票发到群里拍板。',
  },
];

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-16 border-t border-line bg-paper-2/50 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading kicker="怎么算的" title="真实折扣 = 到手价 ÷ 同样的菜在小程序里单点要花的钱">
          团购页上的“原价”是商家自己填的，常常把菜价标高，再塞进纸巾、湿巾、茶位凑数。我们不看它，只看商家自己点餐小程序里的单点价。
        </SectionHeading>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="relative rounded-2xl border border-line bg-card p-5 shadow-card">
              <span className="absolute top-4 right-4 font-serif text-4xl font-black text-paper-3">{i + 1}</span>
              <Icon className="size-6 text-red" aria-hidden />
              <p className="mt-3 font-serif text-lg font-bold text-ink">{title}</p>
              <p className="mt-1 text-sm text-ink-2">{text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 grid gap-4 text-sm text-ink-2 sm:grid-cols-3">
          <p>
            <strong className="text-ink">3 选 1 怎么算？</strong>默认按最贵的选法算（对你最有利），你可以点菜名换成自己真正想吃的。
          </p>
          <p>
            <strong className="text-ink">小程序里没有的菜？</strong>先用团购页的逐项标价顶上，并标成“团购页标价”；连标价都没有的菜，等你补上价格才下结论。
          </p>
          <p>
            <strong className="text-ink">隐私</strong>：截图在你的浏览器里本地识别，不上传到任何服务器；所有计算也都在你的浏览器里完成。
          </p>
        </div>
      </div>
    </section>
  );
}

export default function Showcase() {
  return (
    <div className="min-h-dvh overflow-x-hidden">
      <SiteHeader />
      <main>
        <Hero />
        <RealCase />
        <AppEntry />
        <HowItWorks />
      </main>
      <footer className="board">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <a href="#top" aria-label="团购照妖镜 回到顶部">
            <Wordmark size={36} onDark />
          </a>
          <p className="opacity-75">2026 Qoder 高校创造力大赛 · LifeHack 赛道作品 · 用 Qoder 开发，部署在 Qoder Sites</p>
        </div>
      </footer>
    </div>
  );
}
