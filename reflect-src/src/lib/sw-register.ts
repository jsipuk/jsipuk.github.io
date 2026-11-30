/* Service worker registration with a person-controlled update. Never reloads on its own. */

export interface UpdateHandle {
  apply: () => void;
}

export function registerServiceWorker(onUpdateReady: (h: UpdateHandle) => void): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const base = import.meta.env.BASE_URL;
  let reloading = false;

  const announce = (reg: ServiceWorkerRegistration) => {
    const waiting = reg.waiting;
    if (!waiting || !navigator.serviceWorker.controller) return;
    onUpdateReady({
      apply: () => {
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (reloading) return;
          reloading = true;
          window.location.reload();
        });
        waiting.postMessage({ type: 'REFLECT_SKIP_WAITING' });
      },
    });
  };

  const register = () => {
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base, updateViaCache: 'none' })
      .then((reg) => {
        announce(reg);
        reg.addEventListener('updatefound', () => {
          const sw = reg.installing;
          sw?.addEventListener('statechange', () => {
            if (sw.state === 'installed') announce(reg);
          });
        });
        let last = Date.now();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && Date.now() - last > 60 * 60 * 1000) {
            last = Date.now();
            reg.update().catch(() => undefined);
          }
        });
      })
      .catch(() => {
        /* Offline use won't be available; the app still works online. */
      });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function appUrl(): string {
  return new URL(import.meta.env.BASE_URL, window.location.origin).href;
}
