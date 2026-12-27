import Dexie, { type Table } from 'dexie';
import { DEFAULT_SETTINGS, SEED_EXERCISES, SEED_PROGRAM } from './seed';
import type { CardioRow, Exercise, MetaRow, ProgramDay, SetRow, Settings, Workout, WorkoutExercise } from './types';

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
  }
}

export const db = new GymDB();

async function addMissing<T, K>(table: Table<T, K>, rows: T[], key: (row: T) => unknown) {
  const have = new Set<unknown>(await table.toCollection().primaryKeys());
  await table.bulkAdd(rows.filter((r) => !have.has(key(r))));
}

export async function seed(d: GymDB = db) {
  await d.transaction('rw', d.exercises, d.program, d.meta, async () => {
    await addMissing(d.exercises, SEED_EXERCISES, (e) => e.id);
    await addMissing(d.program, SEED_PROGRAM, (p) => p.weekday);
    if (!(await d.meta.get('settings'))) await d.meta.add({ key: 'settings', value: DEFAULT_SETTINGS });
  });
}

export async function getSettings(d: GymDB = db): Promise<Settings> {
  const row = await d.meta.get('settings');
  return { ...DEFAULT_SETTINGS, ...(row?.value as Partial<Settings> | undefined) };
}

export async function saveSettings(patch: Partial<Settings>, d: GymDB = db) {
  await d.transaction('rw', d.meta, async () => {
    await d.meta.put({ key: 'settings', value: { ...(await getSettings(d)), ...patch } });
  });
}
