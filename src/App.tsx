import { useMemo, useState } from 'react';
import { Camera, Calculator, ClipboardCheck, ScanText } from 'lucide-react';
import { Hero, SiteHeader } from './components/Hero';
import { StoreReport } from './components/StoreReport';
import { UploadStudio } from './components/UploadStudio';
import { Money, SectionHeading } from './components/ui';
import { REAL_CASE, realCaseInitialTweaks } from './data/realCase';
import { auditDeal, compareAcrossPlatforms, rankSetsOnPlatform, storeClaims } from './engine/compare';
import type { UserTweaks } from './types';
import { PLATFORM_META } from './types';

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

export default function App() {
  return (
    <div className="min-h-dvh overflow-x-hidden">
      <SiteHeader />
      <main>
        <Hero />
        <RealCase />
        <section id="mine" className="scroll-mt-16 border-t border-line py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading kicker="照你自己的团购" title="下次聚餐前，先把截图丢进来">
              手机上直接从相册选；电脑上可以拖进来。识别完和上面的真实案例一样：比平台、比套餐、逐项拆单。
            </SectionHeading>
            <UploadStudio />
          </div>
        </section>
        <HowItWorks />
      </main>
      <footer className="board">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="flex items-center gap-2.5">
            <span className="seal size-7 text-[13px] text-[#e9b66a]">验</span>
            <span className="font-serif text-base font-bold">团购照妖镜</span>
          </p>
          <p className="opacity-75">2026 Qoder 高校创造力大赛 · LifeHack 赛道作品 · 用 Qoder 开发，部署在 Qoder Sites</p>
        </div>
      </footer>
    </div>
  );
}
