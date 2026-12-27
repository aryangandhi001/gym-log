import { useState } from 'react';
import { num } from '../lib/format';
import { Sheet } from './Sheet';

interface Props {
  title: string;
  value: number | null;
  decimal: boolean;
  max: number;
  min?: number;
  onSave: (n: number) => void;
  onClose: () => void;
}

/** The first key replaces the old number, like a calculator. */
export function Keypad({ title, value, decimal, max, min = 0, onSave, onClose }: Props) {
  const [text, setText] = useState('');
  const press = (k: string) => {
    if (k === '.' && (text.includes('.') || !decimal)) return;
    const next = text === '' && k === '.' ? '0.' : text === '0' && k !== '.' ? k : text + k;
    if (/^\d{0,4}(\.\d{0,2})?$/.test(next) && Number(next) <= max) setText(next);
  };
  const n = text === '' ? value : Number(text);
  const ok = n !== null && n >= min;
  return (
    <Sheet title={title} onClose={onClose}>
      <output className={`num mb-3 block text-center text-6xl ${text === '' ? 'text-soft' : ''}`}>
        {text || (value === null ? '–' : num(value))}
      </output>
      <div className="grid grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', decimal ? '.' : '', '0'].map((k, i) =>
          k ? <button key={k} className="btn num h-16 text-3xl" onClick={() => press(k)}>{k}</button> : <span key={i} />,
        )}
        <button className="btn h-16" onClick={() => setText(text.slice(0, -1))}>Delete</button>
      </div>
      <button className="btn btn-main mt-3 h-16 w-full text-lg" disabled={!ok} onClick={() => { if (ok) { onSave(n); onClose(); } }}>
        Set
      </button>
    </Sheet>
  );
}
