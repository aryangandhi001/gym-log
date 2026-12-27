import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { db } from './db/db';
import { Food } from './screens/Food';
import { Today } from './screens/Today';
import { useRestAlert } from './ui/useRestAlert';

const TABS = ['Today', 'Food', 'Body', 'Progress', 'Coach'] as const;
type Tab = (typeof TABS)[number];

const LATER: Record<Exclude<Tab, 'Today' | 'Food'>, string> = {
  Body: 'Weight, steps, sleep and photos are not built yet.',
  Progress: 'Charts are not built yet. The sets you log now will appear in them.',
  Coach: 'The weekly check-in is not built yet. It will use the sets you log now.',
};

const tabFromHash = (): Tab => TABS.find((t) => `#${t.toLowerCase()}` === location.hash) ?? 'Today';

export function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  const active = useLiveQuery(() => db.workouts.where('status').equals('active').count());
  useRestAlert();
  useEffect(() => history.replaceState(null, '', `#${tab.toLowerCase()}`), [tab]);

  return (
    <div className="mx-auto flex h-dvh max-w-[480px] flex-col">
      {needRefresh && active === 0 && (
        <div className="flex items-center justify-between gap-3 bg-raised px-4 py-2" role="status">
          <span>A new version is ready. Your logs stay.</span>
          <button className="btn btn-main" onClick={() => void updateServiceWorker(true)}>Update</button>
        </div>
      )}
      <main className="flex min-h-0 flex-1 flex-col">
        {tab === 'Today' ? <Today /> : tab === 'Food' ? <Food /> : (
          <div className="p-5">
            <h1 className="text-2xl font-bold">{tab}</h1>
            <p className="mt-3 text-lg text-soft">{LATER[tab]}</p>
          </div>
        )}
      </main>
      <nav aria-label="Main" className="flex border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => (
          <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}
            className={`h-13 flex-1 border-t-3 text-sm ${t === tab ? 'border-plate font-bold text-ink' : 'border-transparent text-soft'}`}>
            {t}
          </button>
        ))}
      </nav>
    </div>
  );
}
