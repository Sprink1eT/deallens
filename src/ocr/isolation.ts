/**
 * 线上托管平台不一定能配响应头，用 Service Worker（public/coi-sw.js）补上 COOP/COEP，
 * 让 OCR 能用多线程。第一次打开时注册，注册生效后自动刷新一次；失败也不影响使用，只是慢一些。
 */
export function enableCrossOriginIsolation() {
  if (typeof window === 'undefined' || window.crossOriginIsolated) return;
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const KEY = 'deallens-coi-reloaded';
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}coi-sw.js`)
    .then((reg) => {
      const reloadOnce = () => {
        try {
          if (sessionStorage.getItem(KEY)) return;
          sessionStorage.setItem(KEY, '1');
        } catch {
          return;
        }
        window.location.reload();
      };
      if (navigator.serviceWorker.controller) reloadOnce();
      else navigator.serviceWorker.addEventListener('controllerchange', reloadOnce, { once: true });
      void reg;
    })
    .catch(() => undefined);
}
