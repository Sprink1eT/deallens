import { ArrowDown, ArrowRight, Camera, Scale, Layers, Droplets } from 'lucide-react';
import { useMemo } from 'react';
import { DEMO_STORE } from '../data/demoStore';
import { auditDeal } from '../engine/compare';
import { VerdictCard } from './VerdictCard';
import { LogoMark, Wordmark } from './brand/Logo';
import { APP_HREF } from '../router';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-6">
        <a href="#top" aria-label="团购照妖镜 首页" className="flex items-center">
          <span className="sm:hidden">
            <Wordmark size={34} sub={false} />
          </span>
          <span className="hidden sm:block">
            <Wordmark size={40} />
          </span>
        </a>
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          <a href="#real" className="hidden rounded-md px-3 py-2 text-ink-2 hover:bg-paper-2 hover:text-ink sm:inline-block">
            真实案例
          </a>
          <a href="#how" className="hidden rounded-md px-3 py-2 text-ink-2 hover:bg-paper-2 hover:text-ink sm:inline-block">
            怎么算的
          </a>
          <a
            href={APP_HREF}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-red px-4 py-2 font-medium text-[#fff6e6] shadow-card transition hover:bg-red-deep"
          >
            打开工具
            <ArrowRight className="size-4" aria-hidden />
          </a>
        </nav>
      </div>
    </header>
  );
}

const CAPS = [
  { icon: Droplets, title: '挤水分', text: '标高原价、凑数小件，逐项拆穿' },
  { icon: Scale, title: '比平台', text: '同一套餐，四平台谁便宜' },
  { icon: Layers, title: '比套餐', text: '同平台多套餐，哪个最值' },
];

export function Hero() {
  const audit = useMemo(() => auditDeal(DEMO_STORE.deals[0], DEMO_STORE.menu), []);

  return (
    <section id="top" className="relative overflow-hidden">
      {/* 暖光 */}
      <div
        className="pointer-events-none absolute -top-40 right-[-10%] size-[620px] rounded-full opacity-60 blur-3xl"
        style={{ background: 'radial-gradient(circle, #f6c77a 0%, rgba(246,199,122,0) 65%)' }}
        aria-hidden
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-14 sm:px-6 sm:pt-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8 lg:pb-20">
        <div className="rise">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-line-2 bg-card/70 px-3 py-1 text-[13px] text-ink-2">
            <span className="size-1.5 rounded-full bg-red" aria-hidden />
            聚餐前，先看一眼
          </p>
          <h1 className="font-serif text-[38px] leading-[1.18] font-black tracking-tight text-ink sm:text-[56px]">
            团购写着 <span className="text-ink-3 line-through decoration-red decoration-[3px]">3.8 折</span>
            <br />
            照一下只剩 <span className="text-red">7.3 折</span>
          </h1>
          <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-ink-2 sm:text-lg">
            上传团购截图，对照小程序真实菜价，算出你省了多少。
            <strong className="font-semibold text-ink">哪个平台便宜、哪个套餐最值，一眼看清。</strong>
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <a
              href={APP_HREF}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-red px-7 py-3 text-base font-semibold text-[#fff6e6] shadow-lift transition hover:bg-red-deep"
            >
              <Camera className="size-5" aria-hidden />
              上传截图
            </a>
            <a
              href="#real"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-ink/80 px-7 py-3 text-base font-semibold text-ink transition hover:bg-ink hover:text-paper"
            >
              看真实案例
              <ArrowDown className="size-4" aria-hidden />
            </a>
          </div>

          <ul className="mt-8 grid grid-cols-3 gap-2 sm:mt-9 sm:gap-3">
            {CAPS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-xl border border-line bg-card/60 p-2.5 sm:p-3.5">
                <div className="flex items-center gap-1.5 sm:block">
                  <Icon className="size-4 shrink-0 text-red" aria-hidden />
                  <p className="font-serif text-sm font-bold text-ink sm:mt-1.5 sm:text-base">{title}</p>
                </div>
                <p className="mt-1 hidden text-[13px] leading-snug text-ink-2 sm:block">{text}</p>
              </li>
            ))}
          </ul>
        </div>

        {/* 手机端：直接给判决卡；桌面端：放进手机外框，展示移动版界面 */}
        <div className="rise lg:hidden" style={{ animationDelay: '120ms' }}>
          <p className="mb-3 text-center text-xs text-ink-3">虚构示例 · 结论长这样</p>
          <VerdictCard audit={audit} storeName={DEMO_STORE.name} storeTag="虚构示例" compact />
        </div>

        <div className="rise hidden justify-center lg:flex" style={{ animationDelay: '120ms' }}>
          <div className="relative">
            <div className="phone w-[360px]">
              <div className="phone-screen h-[720px]">
                <div className="flex h-full flex-col">
                  <div className="signboard flex items-center gap-3 px-5 pt-11 pb-3">
                    <LogoMark size={36} tone="board" />
                    <div>
                      <p className="text-[11px] tracking-[0.3em] opacity-80">手机上看是这样</p>
                      <p className="font-serif text-xl leading-tight font-black">团购照妖镜</p>
                    </div>
                  </div>
                  <div className="no-scrollbar flex-1 overflow-y-auto px-4 pt-5 pb-6">
                    <VerdictCard audit={audit} storeName={DEMO_STORE.name} storeTag="虚构示例" compact />
                    <div className="mt-6 rounded-xl border border-line bg-card px-4 py-3 text-[13px] leading-snug text-ink-2">
                      <p className="font-semibold text-ink">这单的三个坑</p>
                      <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                        <li>五道菜的标价都比菜单贵，合计虚高 ¥76</li>
                        <li>茶位、小菜、纸巾占了原价 ¥46</li>
                        <li>到店还要另付锅底费 ¥10</li>
                      </ol>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <p className="absolute -bottom-9 w-full text-center text-xs text-ink-3">虚构店铺 · 演示常见注水手法</p>
          </div>
        </div>
      </div>
    </section>
  );
}
