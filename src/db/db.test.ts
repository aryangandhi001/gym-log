import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import * as a from './actions';
import { getSettings, GymDB, saveSettings, seed } from './db';
import { SEED_EXERCISES, SEED_PROGRAM } from './seed';
import type { RestTimer } from './types';

let d: GymDB;
let n = 0;
const at = (iso: string) => Date.parse(`${iso}+05:30`);
const MON = at('2026-12-28T07:00:00');

beforeEach(async () => {
  d = new GymDB(`test-${n++}`);
  await seed(d);
});

const exs = async (id: string) => (await d.workoutExercises.where('workoutId').equals(id).toArray()).sort((x, y) => x.order - y.order);
const setsOf = async (id: string) => (await d.sets.where('workoutExerciseId').equals(id).toArray()).sort((x, y) => x.order - y.order);
const timer = async () => (await d.meta.get('timer'))?.value as RestTimer | undefined;

describe('seed', () => {
  it('has a known exercise for every program item', () => {
    const ids = new Set(SEED_EXERCISES.map((e) => e.id));
    for (const day of SEED_PROGRAM) for (const i of day.items) expect(ids.has(i.exerciseId), i.exerciseId).toBe(true);
    expect(SEED_PROGRAM.map((p) => p.items.reduce((t, i) => t + i.sets, 0))).toEqual([21, 19, 0, 19, 15, 23, 0]);
  });
  it('never overwrites my edits or logs when it runs again', async () => {
    await saveSettings({ programStart: '2027-01-04' }, d);
    await d.exercises.update('squat', { step: 5 });
    const id = await a.startWorkout(1, MON, d);
    d.close();
    d = new GymDB(d.name);
    await seed(d);
    expect((await getSettings(d)).programStart).toBe('2027-01-04');
    expect((await d.exercises.get('squat'))!.step).toBe(5);
    expect(await d.workouts.get(id)).toBeDefined();
  });
});

describe('workout', () => {
  it('starts once, even if tapped twice', async () => {
    const [x, y] = await Promise.all([a.startWorkout(1, MON, d), a.startWorkout(1, MON, d)]);
    expect(x).toBe(y);
    expect(await d.sets.count()).toBe(21);
  });
  it('saves a set, starts the rest timer and ignores a double tap', async () => {
    const id = await a.startWorkout(1, MON, d);
    const bench = (await exs(id))[0]!;
    const [s1] = await setsOf(bench.id);
    await a.completeSet(s1!.id, 67.5, 5, MON, d);
    await a.completeSet(s1!.id, 99, 9, MON + 100, d);
    expect(await d.sets.get(s1!.id)).toMatchObject({ weight: 67.5, reps: 5, doneAt: MON, repsLeft: null });
    expect((await timer())!.endsAt).toBe(MON + 180_000);
    await a.adjustTimer(15, MON, d);
    expect((await timer())!.endsAt).toBe(MON + 195_000);
    await a.adjustTimer(15, MON + 300_000, d);
    expect((await timer())!.endsAt).toBe(MON + 315_000);
  });
  it('counts every fast tap on plus', async () => {
    const id = await a.startWorkout(1, MON, d);
    const [s1] = await setsOf((await exs(id))[0]!.id);
    await Promise.all([1, 2, 3].map(() => a.nudgeSet(s1!.id, 'weight', 2.5, 67.5, d)));
    expect((await d.sets.get(s1!.id))!.weight).toBe(75);
  });
  it('moves on when an exercise is finished, and returns to one left open', async () => {
    const id = await a.startWorkout(1, MON, d);
    const [bench, row] = await exs(id);
    for (const s of await setsOf(bench!.id)) await a.completeSet(s.id, 67.5, 5, MON, d);
    expect((await d.workouts.get(id))!.currentId).toBe(row!.id);
    await a.undoSet((await setsOf(bench!.id))[3]!.id, d);
    expect((await d.workouts.get(id))!.currentId).toBe(bench!.id);
  });
  it('puts warm-ups before working sets', async () => {
    const id = await a.startWorkout(1, MON, d);
    const bench = (await exs(id))[0]!;
    await a.addSet(bench.id, 'warmup', d);
    await a.addSet(bench.id, 'warmup', d);
    await a.addSet(bench.id, 'work', d);
    expect((await setsOf(bench.id)).map((s) => s.kind)).toEqual(['warmup', 'warmup', 'work', 'work', 'work', 'work', 'work']);
  });
  it('swaps for today only and keeps finished sets with the old exercise', async () => {
    const id = await a.startWorkout(1, MON, d);
    const bench = (await exs(id))[0]!;
    await a.completeSet((await setsOf(bench.id))[0]!.id, 67.5, 5, MON, d);
    await a.swapExercise(bench.id, (await d.exercises.get('machine-press'))!, d);
    const [old, next, third] = await exs(id);
    expect([old!.name, next!.name, third!.name]).toEqual(['Bench press', 'Machine press', 'Wide-grip row']);
    expect((await setsOf(old!.id)).length).toBe(1);
    expect((await setsOf(next!.id)).length).toBe(3);
    expect(next!.target.startWeight).toBeUndefined();
    expect((await d.program.get(1))!.items[0]!.exerciseId).toBe('bench-press');
  });
  it('tracks the same exercise on two days separately', async () => {
    const mon = await a.startWorkout(1, MON, d);
    const raise = (await exs(mon)).find((e) => e.exerciseId === 'lateral-raise')!;
    await a.completeSet((await setsOf(raise.id))[0]!.id, 10, 15, MON, d);
    await a.finishWorkout(mon, '', MON, d);
    const thu = await a.startWorkout(4, at('2026-12-31T07:00:00'), d);
    expect(await a.lastSession('4:lateral-raise', thu, d)).toBeNull();
    expect((await a.lastSession('1:lateral-raise', thu, d))!.sets[0]!.weight).toBe(10);
  });
  it('looks past a missed or skipped week for the last numbers', async () => {
    const w1 = await a.startWorkout(1, MON, d);
    await a.completeSet((await setsOf((await exs(w1))[0]!.id))[0]!.id, 67.5, 6, MON, d);
    await a.finishWorkout(w1, '', MON, d);
    const w3 = await a.startWorkout(1, at('2027-01-11T07:00:00'), d);
    await a.finishWorkout(w3, '', undefined, d);
    const w4 = await a.startWorkout(1, at('2027-01-18T07:00:00'), d);
    expect((await a.lastSession('1:bench-press', w4, d))!.date).toBe('2026-12-28');
  });
  it('keeps the start date for a workout that crosses midnight, and ends at the last set', async () => {
    const id = await a.startWorkout(1, at('2026-12-28T23:30:00'), d);
    const end = at('2026-12-29T00:20:00');
    await a.completeSet((await setsOf((await exs(id))[0]!.id))[0]!.id, 67.5, 6, end, d);
    await a.finishWorkout(id, '', at('2026-12-29T09:00:00'), d);
    expect(await d.workouts.get(id)).toMatchObject({ date: '2026-12-28', finishedAt: end, status: 'done' });
  });
});
