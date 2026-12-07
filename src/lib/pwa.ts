// Service-worker update handling. registerType is "prompt": a new version waits until the user taps
// "Update available" — the app never reloads by itself.

import { useEffect, useMemo, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const CHECK_INTERVAL_MS = 60 * 60 * 1000; // while the app stays open and visible
const MIN_GAP_MS = 5 * 60 * 1000; // throttle checks triggered by returning to the app

let registration: ServiceWorkerRegistration | undefined;
let lastCheck = 0;

/** Ask the browser to look for a new service worker (only when online). */
export async function checkForUpdate(force = false): Promise<void> {
  if (!registration || !navigator.onLine) return;
  if (!force && Date.now() - lastCheck < MIN_GAP_MS) return;
  if (registration.installing) return;
  lastCheck = Date.now();
  try {
    await registration.update();
  } catch {
    // offline or server unreachable: try again later
  }
}

export interface AppUpdate {
  needRefresh: boolean;
  offlineReady: boolean;
  dismissOfflineReady: () => void;
  /** Activate the waiting service worker and reload. Only call from a user tap. */
  applyUpdate: () => void;
  hasServiceWorker: boolean;
}

export function useAppUpdate(): AppUpdate {
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      registration = reg;
      void checkForUpdate(true); // on launch
    },
    onRegisterError(e) {
      console.warn('service worker registration failed', e);
    },
  });

  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkForUpdate();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    timer.current = window.setInterval(() => {
      if (document.visibilityState === 'visible') void checkForUpdate(true);
    }, CHECK_INTERVAL_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
      window.clearInterval(timer.current);
    };
  }, []);

  return useMemo(
    () => ({
      needRefresh,
      offlineReady,
      dismissOfflineReady: () => setOfflineReady(false),
      applyUpdate: () => void updateServiceWorker(true),
      hasServiceWorker: 'serviceWorker' in navigator,
    }),
    [needRefresh, offlineReady, setOfflineReady, updateServiceWorker],
  );
}
