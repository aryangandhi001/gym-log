import { createRoot } from 'react-dom/client';
import { App } from './App';
import { seed } from './db/db';
import './index.css';

const root = createRoot(document.getElementById('root')!);

seed()
  .then(() => {
    void navigator.storage?.persist?.();
    root.render(<App />);
  })
  .catch((e: unknown) => {
    root.render(
      <div role="alert" className="p-6">
        <h1 className="text-xl font-bold">The log could not be opened</h1>
        <p className="mt-2">Your data has not been changed. Close other Gym Log tabs, check that the phone has free space, then open the app again.</p>
        <p className="mt-4 text-soft">{String(e)}</p>
      </div>,
    );
  });
