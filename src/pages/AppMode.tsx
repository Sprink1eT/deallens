import { ArrowLeft, Camera, ClipboardCheck, Lock, ScanText, Scale } from 'lucide-react';
import { useEffect } from 'react';
import { LogoMark, Wordmark } from '../components/brand/Logo';
import { UploadStudio } from '../components/UploadStudio';
import { warmupOcr } from '../ocr/client';
import { HOME_HREF } from '../router';

const FLOW = [
  { icon: Camera, title: '传截图', text: '团购页 + 小程序菜单' },
  { icon: ScanText, title: '本地识别', text: '不上传，约 5~20 秒/张' },
  { icon: ClipboardCheck, title: '核对补价', text: '认错的点一下就能改' },
  { icon: Scale, title: '看结论', text: '真实折扣、比平台、比套餐' },
];

const SHOT_TIPS = [
  {
    title: '团购套餐详情页',
    text: '美团 / 大众点评 / 抖音 / 抖省省，截到“套餐内容”逐项菜名和价格那一屏，长截图最好。同一个套餐在几个平台各截一张，就能比平台。',
    must: true,
  },
  {
    title: '商家点餐小程序菜单',
    text: '到店扫码点餐的小程序里，菜单页长截图（可分几张）。有了它才能按真实单点价算折扣。',
    must: false,
  },
  {
    title: '没有小程序菜单也行',
    text: '识别完会列出查不到价格的菜，你填几个价格，或者直接把菜价打成文字贴进“手动录入菜价表”。',
    must: false,
  },
];

/** 判断是否适合自动预下载模型（省流量模式、2G/3G 下不自动下载） */
function canPrefetch(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (!c) return true;
  return !c.saveData && !/(^|-)2g|3g/.test(c.effectiveType ?? '');
}

/** 用户版工具页：打开就能用，不讲故事，只走“上传 → 识别 → 核对 → 结论” */
export default function AppMode({ demo = false }: { demo?: boolean }) {
  useEffect(() => {
    if (canPrefetch()) warmupOcr().catch(() => undefined);
  }, []);

  return (
    <div className="min-h-dvh overflow-x-hidden">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <a href={HOME_HREF} aria-label="团购照妖镜 作品介绍" className="flex items-center">
            <Wordmark size={34} sub={false} />
          </a>
          <a
            href={HOME_HREF}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-ink-2 hover:bg-paper-2 hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden />
            作品介绍
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10">
        <div className="rise">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-green-soft px-2.5 py-0.5 text-xs font-medium text-green">
            <Lock className="size-3" aria-hidden /> 截图只在你的设备上识别
          </p>
          <h1 className="mt-3 font-serif text-[30px] leading-tight font-black text-ink sm:text-[40px]">照一照你的团购</h1>
          <p className="mt-2 max-w-2xl text-[15px] text-ink-2 sm:text-base">
            把几个平台的团购截图和商家小程序菜单一起放进来，算出真实折扣，告诉你哪个平台最便宜、哪个套餐最值。
          </p>
        </div>

        <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="使用步骤">
          {FLOW.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex items-start gap-2.5 rounded-xl border border-line bg-card/70 px-3 py-2.5">
              <span className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-paper">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <Icon className="size-3.5 text-red" aria-hidden />
                  {title}
                </span>
                <span className="block text-xs leading-snug text-ink-3">{text}</span>
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-6">
          <UploadStudio autoSample={demo} />
        </div>

        <section className="mt-12" aria-labelledby="tips">
          <h2 id="tips" className="font-serif text-xl font-black text-ink">该截哪几张？</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {SHOT_TIPS.map((t) => (
              <div key={t.title} className="rounded-2xl border border-line bg-card p-4 shadow-card">
                <p className="flex items-center gap-2 font-semibold text-ink">
                  {t.title}
                  <span
                    className={`rounded px-1.5 py-px text-[11px] font-medium ${t.must ? 'bg-red-soft text-red-deep' : 'bg-paper-2 text-ink-2'}`}
                  >
                    {t.must ? '必须' : '推荐'}
                  </span>
                </p>
                <p className="mt-1.5 text-sm text-ink-2">{t.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-4xl flex-col gap-2 px-4 py-6 text-xs text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span className="flex items-center gap-2">
            <LogoMark size={20} />
            团购照妖镜 · 所有识别和计算都在你的浏览器里完成
          </span>
          <a href={HOME_HREF} className="hover:text-ink">
            了解它是怎么算的 →
          </a>
        </div>
      </footer>
    </div>
  );
}
