import { useEffect, useState } from 'react';

/** Current time, corrected at once when the app comes back to the front. */
export function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, everyMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [everyMs]);
  return now;
}

/** Keeps the screen on. The browser drops the lock when the app is hidden, so ask again on return. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const get = async () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      try {
        const l = await navigator.wakeLock.request('screen');
        if (gone) void l.release();
        else lock = l;
      } catch {
        // Battery saver can refuse. The timer still works from its saved end time.
      }
    };
    void get();
    document.addEventListener('visibilitychange', get);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', get);
      void lock?.release();
    };
  }, []);
}
