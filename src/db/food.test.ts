import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { getSettings, GymDB, saveSettings, seed } from './db';
import * as f from './foodActions';
import { nutrientsOf } from '../food/nutrition';

let d: GymDB;
let n = 0;
beforeEach(async () => {
  d = new GymDB(`food-${n++}`);
  await seed(d);
});

const DAL = { amount: 1, unit: 'katori', unitSize: 150 } as const;

describe('food diary', () => {
  it('keeps past days as they were when I edit a food', async () => {
    const dal = (await d.foods.get('dal'))!;
    const e = await f.addEntry(dal, DAL, '2026-12-28', 'lunch', 1, d);
    await f.saveFood({ ...dal, values: { ...dal.values, kcal: 999 } }, d);
    expect(nutrientsOf((await d.entries.get(e.id))!).kcal).toBe(120);
  });
  it('restores a deleted entry exactly', async () => {
    const e = await f.addEntry((await d.foods.get('dal'))!, DAL, '2026-12-28', 'lunch', 1, d);
    await f.removeEntry(e.id, d);
    expect(await d.entries.count()).toBe(0);
    await f.restoreEntry(e, d);
    expect(await d.entries.get(e.id)).toEqual(e);
  });
  it('does not overwrite foods or meals I changed when the app updates', async () => {
    await d.foods.update('dal', { name: 'My dal' });
    await d.meals.update('snacks', { hidden: true });
    await f.addMeal('Late', d);
    await seed(d);
    expect((await d.foods.get('dal'))!.name).toBe('My dal');
    expect((await d.meals.get('snacks'))!.hidden).toBe(true);
    expect((await d.meals.toArray()).find((m) => m.name === 'Late')!.order).toBe(6);
  });
  it('keeps both of two quick target edits', async () => {
    await Promise.all([
      saveSettings((s) => ({ targets: { ...s.targets, kcal: 2000 } }), d),
      saveSettings((s) => ({ targets: { ...s.targets, fat: 55 } }), d),
    ]);
    expect((await getSettings(d)).targets).toMatchObject({ kcal: 2000, fat: 55 });
  });
});

describe('update from the first version', () => {
  it('keeps workouts, sets and settings, and adds the food tables', async () => {
    const name = 'from-v1';
    const old = new Dexie(name);
    old.version(1).stores({
      exercises: 'id', program: 'weekday', workouts: 'id, date, status', workoutExercises: 'id, workoutId, slot, exerciseId, date',
      sets: 'id, workoutId, workoutExerciseId, slot, exerciseId, date', cardio: 'id, workoutId, date', meta: 'key',
    });
    await old.table('workouts').add({ id: 'w', date: '2026-12-28', status: 'active' });
    await old.table('sets').add({ id: 's', workoutId: 'w', weight: 60 });
    await old.table('meta').add({ key: 'settings', value: { programStart: '2027-01-04' } });
    old.close();
    const now = new GymDB(name);
    await seed(now);
    expect(await now.workouts.get('w')).toBeDefined();
    expect((await now.sets.get('s'))!.weight).toBe(60);
    expect(await getSettings(now)).toMatchObject({ programStart: '2027-01-04', katoriMl: 150 });
    expect(await now.foods.count()).toBe(35);
  });
});
