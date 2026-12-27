import type { Equipment, SetRow, Target } from '../db/types';

type Logged = Pick<SetRow, 'weight' | 'reps' | 'kind' | 'doneAt'>;
export interface Prefill {
  weight: number | null;
  reps: number;
}

const WARMUP_SHARE = [0.5, 0.7, 0.85];
const WARMUP_REPS = [8, 5, 3];
const EMPTY_BAR = 20;

export const roundToStep = (w: number, step: number) => Math.round(w / step) * step;

const working = (sets: Logged[]) => sets.filter((s) => s.kind === 'work' && s.doneAt !== null && s.weight !== null);

/** What the next working set should start from, so repeating last week is one tap. */
export function prefillWork(index: number, today: Logged[], last: Logged[], target: Target, equipment: Equipment): Prefill {
  const done = working(today);
  const prev = working(last);
  const lastSame = prev[index] ?? prev.at(-1);
  const doneLast = done.at(-1);
  const prevPeer = prev[done.length - 1];

  let weight = lastSame?.weight ?? target.startWeight ?? (equipment === 'bodyweight' ? 0 : null);
  // I used a different weight today than last time, so stay with today's.
  if (doneLast && doneLast.weight !== prevPeer?.weight) weight = doneLast.weight;
  return { weight, reps: lastSame?.reps ?? target.repMin };
}

/** Warm-ups ramp up to the working weight. */
export function prefillWarmup(index: number, workWeight: number | null, equipment: Equipment, step: number): Prefill {
  const i = Math.min(index, WARMUP_SHARE.length - 1);
  const reps = WARMUP_REPS[i]!;
  if (equipment === 'bodyweight') return { weight: 0, reps };
  if (workWeight === null) return { weight: null, reps };
  const w = roundToStep(workWeight * WARMUP_SHARE[i]!, step);
  return { weight: Math.max(w, equipment === 'barbell' ? Math.min(EMPTY_BAR, workWeight) : Math.min(step, workWeight)), reps };
}
