import { useEffect, useState } from 'react';

/**
 * 两个页面共用一个静态站：
 * - 作品展示页（默认，给评委看“为什么做、怎么算、真实案例”）
 * - 用户版工具页 `#/app`（打开就能用的上传 → 识别 → 结论流程）
 * 用 hash 路由，静态托管不需要配置回退规则；展示页里的 #real、#how 锚点照常工作。
 */
export type Route = 'showcase' | 'app';

export const APP_HREF = '#/app';
export const HOME_HREF = '#/';

function current(): Route {
  return window.location.hash.startsWith('#/app') ? 'app' : 'showcase';
}

export function useRoute(): { route: Route; demo: boolean } {
  const [route, setRoute] = useState<Route>(current);
  const [demo, setDemo] = useState(() => window.location.hash.startsWith('#/app/demo'));
  useEffect(() => {
    const on = () => {
      const next = current();
      setDemo(window.location.hash.startsWith('#/app/demo'));
      setRoute((prev) => {
        if (prev !== next) window.scrollTo({ top: 0 });
        return next;
      });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    document.title = route === 'app' ? '照一照我的团购 · 团购照妖镜' : '团购照妖镜 · 一眼看穿团购的真实折扣';
  }, [route]);
  return { route, demo };
}
