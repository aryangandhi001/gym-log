import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { db } from '../db/db';
import type { RestTimer } from '../db/types';

const PATTERN = [400, 150, 400, 150, 400];
/** If the phone paused the app and I come back much later, a buzz would only confuse. */
const LATE_MS = 10_000;

async function alertRestOver() {
  if (document.visibilityState === 'visible') {
    navigator.vibrate?.(PATTERN);
    return;
  }
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker?.getRegistration();
  const options = { body: 'Next set', tag: 'rest', renotify: true, vibrate: PATTERN, icon: `${import.meta.env.BASE_URL}icon-192.png` };
  await reg?.showNotification('Rest is over', options as NotificationOptions);
}

/** Runs at app level, so the alert works on every tab. */
export function useRestAlert() {
  const timer = useLiveQuery(async () => (await db.meta.get('timer'))?.value as RestTimer | undefined);
  const endsAt = timer?.endsAt;
  useEffect(() => {
    if (!endsAt || endsAt <= Date.now()) return;
    let fired = false;
    const check = () => {
      const late = Date.now() - endsAt;
      if (fired || late < 0) return;
      fired = true;
      clearInterval(id);
      if (late < LATE_MS) void alertRestOver();
    };
    const id = setInterval(check, 200);
    return () => clearInterval(id);
  }, [endsAt]);
}
