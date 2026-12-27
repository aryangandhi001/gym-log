import Dexie, { type Table } from 'dexie';
import { DEFAULT_SETTINGS, SEED_EXERCISES, SEED_PROGRAM } from './seed';
import { SEED_FOODS, SEED_MEALS } from './foodSeed';
import type { CardioRow, Entry, Exercise, Food, FoodDay, Meal, MetaRow, ProgramDay, SetRow, Settings, Workout, WorkoutExercise } from './types';

/**
 * Schema rules, so an update never wipes logs:
 * - never edit a released version() block; add a new one with .upgrade()
 * - never rename the database
 * - seeding only adds rows that are missing
 */
export class GymDB extends Dexie {
  exercises!: Table<Exercise, string>;
  program!: Table<ProgramDay, number>;
  workouts!: Table<Workout, string>;
  workoutExercises!: Table<WorkoutExercise, string>;
  sets!: Table<SetRow, string>;
  cardio!: Table<CardioRow, string>;
  meta!: Table<MetaRow, string>;
  foods!: Table<Food, string>;
  entries!: Table<Entry, string>;
  meals!: Table<Meal, string>;
  foodDays!: Table<FoodDay, string>;

  constructor(name = 'gym-log') {
    super(name);
    this.version(1).stores({
      exercises: 'id',
      program: 'weekday',
      workouts: 'id, date, status',
      workoutExercises: 'id, workoutId, slot, exerciseId, date',
      sets: 'id, workoutId, workoutExerciseId, slot, exerciseId, date',
      cardio: 'id, workoutId, date',
      meta: 'key',
    });
    this.version(2).stores({
      foods: 'id',
      entries: 'id, date, foodId',
      meals: 'id',
      foodDays: 'date',
    });
  }
}

export const db = new GymDB();

async function addMissing<T, K>(table: Table<T, K>, rows: T[], key: (row: T) => unknown) {
  const have = new Set<unknown>(await table.toCollection().primaryKeys());
  await table.bulkAdd(rows.filter((r) => !have.has(key(r))));
}

export async function seed(d: GymDB = db) {
  await d.transaction('rw', [d.exercises, d.program, d.meta, d.foods, d.meals], async () => {
    await addMissing(d.exercises, SEED_EXERCISES, (e) => e.id);
    await addMissing(d.program, SEED_PROGRAM, (p) => p.weekday);
    await addMissing(d.foods, SEED_FOODS, (f) => f.id);
    await addMissing(d.meals, SEED_MEALS, (m) => m.id);
    if (!(await d.meta.get('settings'))) await d.meta.add({ key: 'settings', value: DEFAULT_SETTINGS });
  });
}

export async function getSettings(d: GymDB = db): Promise<Settings> {
  const row = await d.meta.get('settings');
  return { ...DEFAULT_SETTINGS, ...(row?.value as Partial<Settings> | undefined) };
}

/** Pass a function when the new value depends on the stored one, so quick edits don't overwrite each other. */
export async function saveSettings(patch: Partial<Settings> | ((s: Settings) => Partial<Settings>), d: GymDB = db) {
  await d.transaction('rw', d.meta, async () => {
    const now = await getSettings(d);
    await d.meta.put({ key: 'settings', value: { ...now, ...(typeof patch === 'function' ? patch(now) : patch) } });
  });
}
