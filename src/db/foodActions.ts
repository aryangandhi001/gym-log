import type { Day } from '../lib/dates';
import { db, type GymDB } from './db';
import type { Entry, Food, Nutrients, Unit } from './types';

const uid = () => crypto.randomUUID();

export interface Portion {
  amount: number;
  unit: Unit;
  unitSize: number;
}

export async function addEntry(food: Food, portion: Portion, date: Day, mealId: string, now = Date.now(), d: GymDB = db): Promise<Entry> {
  const entry: Entry = {
    id: uid(), date, mealId, foodId: food.id, name: food.name, trust: food.trust, base: food.base, per: food.per,
    values: { ...food.values }, ...portion, addedAt: now, ...(food.state && { state: food.state }),
  };
  await d.entries.add(entry);
  return entry;
}

export async function quickAdd(name: string, values: Nutrients, date: Day, mealId: string, now = Date.now(), d: GymDB = db): Promise<Entry> {
  const entry: Entry = {
    id: uid(), date, mealId, foodId: null, name: name.trim() || 'Quick add', trust: 'mine', base: 'g', per: 1,
    values, amount: 1, unit: 'serving', unitSize: 1, addedAt: now,
  };
  await d.entries.add(entry);
  return entry;
}

export const patchEntry = (id: string, patch: Partial<Portion & Pick<Entry, 'mealId'>>, d: GymDB = db) => d.entries.update(id, patch);
export const removeEntry = (id: string, d: GymDB = db) => d.entries.delete(id);
export const restoreEntry = (entry: Entry, d: GymDB = db) => d.entries.put(entry);

/** Diary entries hold their own copy of the values, so this never changes past days. */
export const saveFood = (food: Food, d: GymDB = db) => d.foods.put(food);
export const newFoodId = () => `mine-${uid()}`;

export async function addMeal(name: string, d: GymDB = db) {
  await d.transaction('rw', d.meals, async () => {
    const order = Math.max(-1, ...(await d.meals.toArray()).map((m) => m.order)) + 1;
    await d.meals.add({ id: uid(), name: name.trim(), order, hidden: false });
  });
}

export const setFinished = (date: Day, finished: boolean, d: GymDB = db) => d.foodDays.put({ date, finished });
