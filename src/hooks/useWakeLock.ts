import { useEffect } from 'react';

/** Keeps the screen on while the app is visible (where the browser supports it). */
export function useWakeLock() {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (cancelled) void lock.release();
      } catch {
        // Denied (e.g. battery saver); nothing to do.
      }
    };

    // The browser releases the lock whenever the page is hidden.
    document.addEventListener('visibilitychange', acquire);
    void acquire();
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release();
    };
  }, []);
}
