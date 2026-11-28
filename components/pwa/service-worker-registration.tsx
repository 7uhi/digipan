'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';

const HOUR = 60 * 60 * 1000;

/** Registers the offline service worker and offers a refresh when a new version is ready. */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    // In development, a cached app would hide code changes.
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const sw = navigator.serviceWorker;
    // On a first visit the new worker takes control without a reload; only
    // reload when an existing worker is replaced by an update.
    const hadController = !!sw.controller;
    let registration: ServiceWorkerRegistration | undefined;

    function offerUpdate(worker: ServiceWorker) {
      toast('A new version of DigiPan is ready.', {
        id: 'app-update',
        duration: Infinity,
        action: { label: 'Refresh', onClick: () => worker.postMessage({ type: 'SKIP_WAITING' }) },
      });
    }

    function watch(reg: ServiceWorkerRegistration) {
      if (reg.waiting && sw.controller) offerUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && sw.controller) offerUpdate(worker);
        });
      });
    }

    // Home-screen apps can stay open for days, so check when the app comes back.
    function checkForUpdate() {
      if (document.visibilityState === 'visible') registration?.update().catch(() => {});
    }

    function onControllerChange() {
      if (hadController) window.location.reload();
    }

    sw.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', checkForUpdate);
    const timer = window.setInterval(checkForUpdate, HOUR);
    sw.register('/sw.js')
      .then((reg) => {
        registration = reg;
        watch(reg);
      })
      .catch(() => {
        // The app still works online without offline support.
      });

    return () => {
      sw.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', checkForUpdate);
      window.clearInterval(timer);
    };
  }, []);

  return null;
}
