import type { Entry, Unit } from '../db/types';
import { minuteOfDay } from '../lib/dates';

export interface Recent {
  foodId: string;
  amount: number;
  unit: Unit;
  score: number;
}

const DAY_MS = 86_400_000;
const HALF_LIFE_DAYS = 14;
const NEAR_MIN = 120;

/** Foods I am likely to want now: eaten recently, often, in this meal and near this time of day. */
export function rankRecents(entries: Entry[], mealId: string, now: number): Recent[] {
  const byFood = new Map<string, { score: number; last: Entry }>();
  const minute = minuteOfDay(now);
  for (const e of entries) {
    if (!e.foodId) continue;
    const gap = Math.abs(minuteOfDay(e.addedAt) - minute);
    const near = Math.min(gap, 1440 - gap) <= NEAR_MIN;
    const age = Math.max(0, now - e.addedAt) / DAY_MS;
    const score = 0.5 ** (age / HALF_LIFE_DAYS) * (e.mealId === mealId ? 4 : 1) * (near ? 1.5 : 1);
    const seen = byFood.get(e.foodId);
    // My last amount in this meal wins over a newer amount from another meal.
    const better = !seen
      || (e.mealId === mealId) > (seen.last.mealId === mealId)
      || (e.mealId === mealId) === (seen.last.mealId === mealId) && e.addedAt > seen.last.addedAt;
    byFood.set(e.foodId, { score: (seen?.score ?? 0) + score, last: better ? e : seen.last });
  }
  return [...byFood].map(([foodId, { score, last }]) => ({ foodId, score, amount: last.amount, unit: last.unit }))
    .sort((a, b) => b.score - a.score);
}
