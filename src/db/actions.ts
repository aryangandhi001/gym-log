import { dayOf, type Weekday } from '../lib/dates';
import { db, type GymDB } from './db';
import type { CardioRow, Equipment, Exercise, RestTimer, SetRow, Target, WorkoutExercise } from './types';

const uid = () => crypto.randomUUID();
export const slotOf = (programDay: Weekday, exerciseId: string) => `${programDay}:${exerciseId}`;
const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order;

const WARMUP_REST_SEC = 60;
const logTables = (d: GymDB) => [d.workouts, d.workoutExercises, d.sets, d.cardio, d.exercises, d.program, d.meta];

const blankSet = (we: WorkoutExercise, order: number, kind: SetRow['kind']): SetRow => ({
  id: uid(), workoutId: we.workoutId, workoutExerciseId: we.id, slot: we.slot, exerciseId: we.exerciseId,
  date: we.date, order, kind, weight: null, reps: null, repsLeft: null, doneAt: null,
});

export async function startWorkout(programDay: Weekday, now = Date.now(), d: GymDB = db): Promise<string> {
  return d.transaction('rw', logTables(d), async () => {
    const active = await d.workouts.where('status').equals('active').first();
    if (active) return active.id;
    const plan = await d.program.get(programDay);
    if (!plan || plan.rest) throw new Error('No session on this day');
    const exercises = await d.exercises.bulkGet(plan.items.map((i) => i.exerciseId));
    const id = uid();
    const date = dayOf(now);
    const wes: WorkoutExercise[] = plan.items.map(({ exerciseId, ...target }, order) => {
      const e = exercises[order];
      if (!e) throw new Error(`Missing exercise ${exerciseId}`);
      return {
        id: uid(), workoutId: id, order, exerciseId, slot: slotOf(programDay, exerciseId), date,
        name: e.name, equipment: e.equipment, step: e.step, target, skipped: false, pain: false, note: '',
      };
    });
    const cardio: CardioRow[] = plan.cardio.map((c, i) => ({
      id: uid(), workoutId: id, date, order: 100 + i, kind: c.kind, label: c.label, target: c.target,
      minutes: c.minutes ?? null, incline: null, speed: null, rounds: c.rounds ?? null, doneAt: null,
    }));
    // Cardio repeats last time's numbers.
    for (const c of cardio) {
      const last = (await d.cardio.filter((x) => x.label === c.label && x.doneAt !== null).toArray())
        .sort((a, b) => b.doneAt! - a.doneAt!)[0];
      if (last) Object.assign(c, { minutes: last.minutes, incline: last.incline, speed: last.speed, rounds: last.rounds });
    }
    await d.workouts.add({
      id, date, programDay, title: plan.title, status: 'active', startedAt: now, finishedAt: null,
      currentId: wes[0]?.id ?? null, note: '',
    });
    await d.workoutExercises.bulkAdd(wes);
    await d.sets.bulkAdd(wes.flatMap((we) => Array.from({ length: we.target.sets }, (_, i) => blankSet(we, i, 'work'))));
    await d.cardio.bulkAdd(cardio);
    return id;
  });
}

/** The most recent finished session of this slot, before the given workout. */
export async function lastSession(slot: string, workoutId: string, d: GymDB = db): Promise<{ date: string; pain: boolean; sets: SetRow[] } | null> {
  const wes = (await d.workoutExercises.where('slot').equals(slot).toArray()).filter((w) => w.workoutId !== workoutId);
  const current = await d.workouts.get(workoutId);
  const workouts = await d.workouts.bulkGet(wes.map((w) => w.workoutId));
  const candidates = wes
    .map((we, i) => ({ we, w: workouts[i] }))
    .filter((c) => c.w && c.w.status === 'done' && (!current || c.w.startedAt < current.startedAt))
    .sort((a, b) => b.w!.startedAt - a.w!.startedAt);
  for (const { we } of candidates) {
    const sets = (await d.sets.where('workoutExerciseId').equals(we.id).toArray())
      .filter((s) => s.kind === 'work' && s.doneAt !== null).sort(byOrder);
    if (sets.length) return { date: we.date, pain: we.pain, sets };
  }
  return null;
}

export async function patchSet(id: string, patch: Partial<Pick<SetRow, 'weight' | 'reps' | 'repsLeft'>>, d: GymDB = db) {
  await d.sets.update(id, patch);
}

/** Plus and minus buttons. Reads the stored value inside a transaction so fast taps all count. */
export async function nudgeSet(id: string, field: 'weight' | 'reps', delta: number, shown: number | null, d: GymDB = db) {
  await d.transaction('rw', d.sets, async () => {
    const s = await d.sets.get(id);
    if (!s) return;
    const next = Math.round(((s[field] ?? shown ?? 0) + delta) * 100) / 100;
    await d.sets.update(id, { [field]: Math.max(field === 'reps' ? 1 : 0, next) });
  });
}

/** Finds what to do after a set: same exercise first, then later ones, then earlier unfinished ones. */
async function nextOpen(workoutId: string, fromOrder: number, d: GymDB): Promise<string | null> {
  const wes = (await d.workoutExercises.where('workoutId').equals(workoutId).toArray()).filter((w) => !w.skipped).sort(byOrder);
  const open = new Set((await d.sets.where('workoutId').equals(workoutId).toArray())
    .filter((s) => s.doneAt === null && s.kind === 'work').map((s) => s.workoutExerciseId));
  const todo = wes.filter((w) => open.has(w.id));
  const next = todo.find((w) => w.order >= fromOrder) ?? todo[0];
  if (next) return next.id;
  const cardio = (await d.cardio.where('workoutId').equals(workoutId).toArray()).sort(byOrder).find((c) => c.doneAt === null);
  return cardio?.id ?? null;
}

export async function completeSet(id: string, weight: number, reps: number, now = Date.now(), d: GymDB = db) {
  await d.transaction('rw', logTables(d), async () => {
    const s = await d.sets.get(id);
    if (!s || s.doneAt !== null) return;
    // The stored draft wins over what the button was showing.
    await d.sets.update(id, { weight: s.weight ?? weight, reps: s.reps ?? reps, doneAt: now });
    const we = (await d.workoutExercises.get(s.workoutExerciseId))!;
    const siblings = await d.sets.where('workoutExerciseId').equals(we.id).toArray();
    const next = siblings.some((x) => x.doneAt === null) ? we.id : await nextOpen(s.workoutId, we.order, d);
    await d.workouts.update(s.workoutId, { currentId: next });
    const more = next !== null && (await d.workoutExercises.get(next)) !== undefined;
    const rest = s.kind === 'warmup' ? Math.min(WARMUP_REST_SEC, we.target.restSec) : we.target.restSec;
    if (more) await d.meta.put({ key: 'timer', value: { endsAt: now + rest * 1000, setId: id } satisfies RestTimer });
    else await d.meta.delete('timer');
  });
}

export async function undoSet(id: string, d: GymDB = db) {
  await d.transaction('rw', logTables(d), async () => {
    const s = await d.sets.get(id);
    if (!s) return;
    await d.sets.update(id, { doneAt: null, repsLeft: null });
    await d.workouts.update(s.workoutId, { currentId: s.workoutExerciseId });
    const timer = (await d.meta.get('timer'))?.value as RestTimer | undefined;
    if (timer?.setId === id) await d.meta.delete('timer');
  });
}

export async function addSet(workoutExerciseId: string, kind: SetRow['kind'], d: GymDB = db) {
  await d.transaction('rw', logTables(d), async () => {
    const we = await d.workoutExercises.get(workoutExerciseId);
    if (!we) return;
    const sets = await d.sets.where('workoutExerciseId').equals(we.id).toArray();
    const orders = sets.filter((s) => kind === 'work' || s.kind === 'warmup').map((s) => s.order);
    // Warm-ups live below zero so they always sort before working sets.
    const order = kind === 'work' ? Math.max(-1, ...orders) + 1 : orders.length ? Math.max(...orders) + 1 : -50;
    await d.sets.add(blankSet(we, order, kind));
    await d.workoutExercises.update(we.id, { skipped: false });
    await d.workouts.update(we.workoutId, { currentId: we.id });
  });
}

export async function removeSet(id: string, d: GymDB = db) {
  await d.transaction('rw', d.sets, d.meta, async () => {
    await d.sets.delete(id);
    const timer = (await d.meta.get('timer'))?.value as RestTimer | undefined;
    if (timer?.setId === id) await d.meta.delete('timer');
  });
}

export const openCard = (workoutId: string, id: string | null, d: GymDB = db) => d.workouts.update(workoutId, { currentId: id });

export async function setSkipped(id: string, skipped: boolean, d: GymDB = db) {
  await d.transaction('rw', logTables(d), async () => {
    const we = await d.workoutExercises.get(id);
    if (!we) return;
    await d.workoutExercises.update(id, { skipped });
    await d.workouts.update(we.workoutId, { currentId: skipped ? await nextOpen(we.workoutId, we.order, d) : id });
  });
}

export const patchExercise = (id: string, patch: Partial<Pick<WorkoutExercise, 'pain' | 'note'>>, d: GymDB = db) =>
  d.workoutExercises.update(id, patch);

/** Swap for today only. Finished sets stay with the old exercise; the rest move to the new one. */
export async function swapExercise(id: string, to: Exercise, d: GymDB = db) {
  await d.transaction('rw', logTables(d), async () => {
    const we = await d.workoutExercises.get(id);
    if (!we || we.exerciseId === to.id) return;
    const w = (await d.workouts.get(we.workoutId))!;
    const sets = await d.sets.where('workoutExerciseId').equals(id).toArray();
    const done = sets.filter((s) => s.doneAt !== null);
    const open = sets.filter((s) => s.doneAt === null);
    const openWork = open.filter((s) => s.kind === 'work').length;
    const target: Target = { ...we.target, sets: Math.max(1, openWork) };
    delete target.startWeight;
    const all = (await d.workoutExercises.where('workoutId').equals(w.id).toArray()).sort(byOrder);
    const following = all.find((x) => x.order > we.order);
    const next: WorkoutExercise = {
      id: uid(), workoutId: w.id, date: w.date, exerciseId: to.id, slot: slotOf(w.programDay, to.id),
      order: done.length ? (we.order + (following?.order ?? we.order + 1)) / 2 : we.order,
      name: to.name, equipment: to.equipment, step: to.step, target,
      swappedFrom: we.swappedFrom ?? we.name, skipped: false, pain: false, note: '',
    };
    await d.sets.bulkDelete(open.map((s) => s.id));
    if (!done.length) await d.workoutExercises.delete(id);
    await d.workoutExercises.add(next);
    await d.sets.bulkAdd(Array.from({ length: target.sets }, (_, i) => blankSet(next, i, 'work')));
    await d.workouts.update(w.id, { currentId: next.id });
  });
}

export async function createExercise(name: string, equipment: Equipment, like: Exercise | undefined, d: GymDB = db): Promise<Exercise> {
  const e: Exercise = {
    id: `custom-${uid()}`, name: name.trim(), equipment, custom: true,
    step: equipment === 'machine' || equipment === 'cable' ? 5 : 2.5,
    main: like?.main ?? [], helping: like?.helping ?? [],
  };
  await d.exercises.add(e);
  return e;
}

export const patchCardio = (id: string, patch: Partial<CardioRow>, d: GymDB = db) => d.cardio.update(id, patch);

export async function completeCardio(id: string, now = Date.now(), d: GymDB = db) {
  await d.transaction('rw', logTables(d), async () => {
    const c = await d.cardio.get(id);
    if (!c || c.doneAt !== null) return;
    await d.cardio.update(id, { doneAt: now });
    await d.workouts.update(c.workoutId, { currentId: await nextOpen(c.workoutId, 0, d) });
  });
}

export async function adjustTimer(deltaSec: number, now = Date.now(), d: GymDB = db) {
  await d.transaction('rw', d.meta, async () => {
    const t = (await d.meta.get('timer'))?.value as RestTimer | undefined;
    // Adding time after the end counts from now.
    if (t) await d.meta.put({ key: 'timer', value: { ...t, endsAt: Math.max(t.endsAt, now) + deltaSec * 1000 } });
  });
}

export const stopTimer = (d: GymDB = db) => d.meta.delete('timer');

export async function finishWorkout(id: string, note: string, now = Date.now(), d: GymDB = db) {
  await d.transaction('rw', logTables(d), async () => {
    const times = [
      ...(await d.sets.where('workoutId').equals(id).toArray()),
      ...(await d.cardio.where('workoutId').equals(id).toArray()),
    ].map((r) => r.doneAt).filter((t): t is number => t !== null);
    // The end is my last logged set, so forgetting to press Finish does not inflate the duration.
    await d.workouts.update(id, { status: 'done', note, finishedAt: times.length ? Math.max(...times) : now });
    await d.meta.delete('timer');
  });
}

export async function reopenWorkout(id: string, d: GymDB = db) {
  await d.transaction('rw', d.workouts, async () => {
    if (await d.workouts.where('status').equals('active').count()) return;
    await d.workouts.update(id, { status: 'active' });
  });
}

export async function discardWorkout(id: string, d: GymDB = db) {
  await d.transaction('rw', logTables(d), async () => {
    await d.sets.where('workoutId').equals(id).delete();
    await d.workoutExercises.where('workoutId').equals(id).delete();
    await d.cardio.where('workoutId').equals(id).delete();
    await d.workouts.delete(id);
    await d.meta.delete('timer');
  });
}
