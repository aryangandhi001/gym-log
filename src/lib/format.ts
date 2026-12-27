import type { Equipment } from '../db/types';

/** 67.5 -> '67.5', 80 -> '80' */
export const num = (n: number) => String(Math.round(n * 100) / 100);

export function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function duration(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60_000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

export function weightLabel(equipment: Equipment): string {
  switch (equipment) {
    case 'barbell': return 'kg with bar';
    case 'dumbbell': return 'kg per hand';
    case 'bodyweight': return 'kg added';
    default: return 'kg';
  }
}

export function weightText(weight: number, equipment: Equipment): string {
  if (equipment === 'bodyweight') return weight === 0 ? 'Bodyweight' : `+${num(weight)} kg`;
  return equipment === 'dumbbell' ? `${num(weight)} kg per hand` : `${num(weight)} kg`;
}

/** Compact set, such as '67.5 × 5' or 'BW × 10'. */
export function setText(weight: number, reps: number, equipment: Equipment): string {
  const w = equipment !== 'bodyweight' ? num(weight) : weight === 0 ? 'BW' : `BW+${num(weight)}`;
  return `${w} × ${reps}`;
}
