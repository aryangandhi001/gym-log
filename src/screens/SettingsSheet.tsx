import { useEffect, useState } from 'react';
import { saveSettings } from '../db/db';
import type { Settings } from '../db/types';
import { formatDay, mondayOf } from '../lib/dates';
import { Sheet } from '../ui/Sheet';

export function SettingsSheet({ settings, onClose }: { settings: Settings; onClose: () => void }) {
  const [safe, setSafe] = useState<boolean | null>(null);
  const [notify, setNotify] = useState(() => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission));
  useEffect(() => { void navigator.storage?.persisted?.().then(setSafe); }, []);
  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="flex flex-col gap-5">
        <label>
          <span className="mb-1 block">Program starts (always a Monday)</span>
          <input className="field" type="date" value={settings.programStart}
            onChange={(e) => { if (e.target.value) void saveSettings({ programStart: mondayOf(e.target.value) }); }} />
          <span className="mt-1 block text-soft">Week 1 begins {formatDay(settings.programStart)}.</span>
        </label>
        <div>
          <p>Rest alert when the app is in the background</p>
          <p className="mb-2 text-soft">
            {notify === 'granted' ? 'On. Android can still delay it when the phone is locked.'
              : notify === 'denied' ? 'Blocked. Allow notifications for this app in Android settings.'
                : notify === 'unsupported' ? 'This browser does not support it.'
                  : 'Off. The phone vibrates only while the app is open.'}
          </p>
          {notify === 'default' && <button className="btn" onClick={() => void Notification.requestPermission().then(setNotify)}>Turn on</button>}
        </div>
        <div>
          <p>Storage</p>
          <p className="mb-2 text-soft">
            {safe === null ? 'Checking.' : safe ? 'Protected. Android will not clear your logs to free space.'
              : 'Not protected yet. Install the app to the home screen, then ask again.'}
          </p>
          {safe === false && <button className="btn" onClick={() => void navigator.storage.persist().then(setSafe)}>Ask again</button>}
          <p className="mt-2 text-soft">Logs exist only on this phone. Clearing site data or uninstalling can delete them, and backup is not built yet.</p>
        </div>
      </div>
    </Sheet>
  );
}
