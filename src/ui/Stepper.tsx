import { useState } from 'react';
import { num } from '../lib/format';
import { Keypad } from './Keypad';

interface Props {
  label: string;
  /** Short name for screen readers, such as "weight". */
  name: string;
  value: number | null;
  step: number;
  max: number;
  min?: number;
  decimal?: boolean;
  onNudge: (delta: number) => void;
  onSet: (n: number) => void;
}

export function Stepper({ label, name, value, step, max, min = 0, decimal = false, onNudge, onSet }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="my-2 flex items-center gap-2">
      <button className="btn num h-14 w-16 shrink-0 text-4xl" aria-label={`Less ${name}`}
        disabled={value === null || value <= min} onClick={() => onNudge(-Math.min(step, value! - min))}>−</button>
      <button className="flex h-14 min-w-0 flex-1 items-baseline justify-center gap-2 rounded-lg" aria-label={`${name}: ${value === null ? 'not set' : num(value)}, tap to type`}
        onClick={() => setOpen(true)}>
        <span className="num text-5xl leading-14">{value === null ? '–' : num(value)}</span>
        <span className="text-sm text-soft">{label}</span>
      </button>
      <button className="btn num h-14 w-16 shrink-0 text-4xl" aria-label={`More ${name}`}
        disabled={value !== null && value >= max} onClick={() => onNudge(step)}>+</button>
      {open && <Keypad title={name[0]!.toUpperCase() + name.slice(1)} value={value} decimal={decimal} max={max} min={min} onSave={onSet} onClose={() => setOpen(false)} />}
    </div>
  );
}

export function RepsLeft({ value, onPick }: { value: number | null; onPick: (n: number) => void }) {
  return (
    <div className="flex gap-2" role="group" aria-label="Reps left">
      {[0, 1, 2, 3, 4].map((n) => (
        <button key={n} aria-pressed={value === n} aria-label={`${n} reps left`} onClick={() => onPick(n)}
          className={`btn num h-12 flex-1 !px-0 text-2xl ${value === n ? 'btn-main' : ''}`}>{n}</button>
      ))}
    </div>
  );
}
