import type { Food } from '../db/types';

const words = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);

export interface IndexedFood {
  food: Food;
  name: string[];
  other: string[];
}

export const buildIndex = (foods: Food[]): IndexedFood[] =>
  foods.map((food) => ({
    food,
    name: words(food.name),
    other: words([...food.aliases, food.brand ?? '', food.state ?? ''].join(' ')),
  }));

/** Edits needed to turn `q` into the start of `w`. A swap of two neighbours counts as one. */
export function prefixDistance(q: string, w: string, limit: number): number {
  const cols = Math.min(w.length, q.length + limit);
  let before: number[] = [];
  let prev = Array.from({ length: cols + 1 }, (_, j) => j);
  for (let i = 1; i <= q.length; i++) {
    const row = [i];
    for (let j = 1; j <= cols; j++) {
      const cost = q[i - 1] === w[j - 1] ? 0 : 1;
      let d = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && q[i - 1] === w[j - 2] && q[i - 2] === w[j - 1]) d = Math.min(d, before[j - 2]! + 1);
      row.push(d);
    }
    if (Math.min(...row) > limit) return Infinity;
    before = prev;
    prev = row;
  }
  return Math.min(...prev);
}

const typosAllowed = (q: string) => (q.length < 4 ? 0 : q.length < 8 ? 1 : 2);

function wordScore(q: string, list: string[]): number {
  let best = 0;
  for (const w of list) {
    if (w === q) return 10;
    if (w.startsWith(q)) best = Math.max(best, 8);
    else if (q.length >= 3 && w.includes(q)) best = Math.max(best, 5);
  }
  const limit = typosAllowed(q);
  if (best || !limit) return best;
  for (const w of list) {
    // The first letter is rarely wrong, and requiring it keeps odd matches out.
    if (w[0] !== q[0]) continue;
    const d = prefixDistance(q, w, limit);
    if (d <= limit) best = Math.max(best, 4 - d);
  }
  return best;
}

/** Every typed word must match. Better matches come first, then foods I eat more often. */
export function searchFoods(index: IndexedFood[], query: string, usage: ReadonlyMap<string, number> = new Map(), limit = 30): Food[] {
  const qs = words(query);
  if (!qs.length) return [];
  const hits: { food: Food; score: number; used: number }[] = [];
  for (const it of index) {
    let score = 0;
    for (const q of qs) {
      const s = Math.max(wordScore(q, it.name) * 1.2, wordScore(q, it.other));
      if (!s) { score = 0; break; }
      score += s;
    }
    if (score) hits.push({ food: it.food, score, used: usage.get(it.food.id) ?? 0 });
  }
  return hits
    .sort((a, b) => b.score - a.score || b.used - a.used || a.food.name.length - b.food.name.length || a.food.name.localeCompare(b.food.name))
    .slice(0, limit).map((h) => h.food);
}
