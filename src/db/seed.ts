import type { Weekday } from '../lib/dates';
import type { CardioPlan, Equipment, Exercise, Muscle, ProgramDay, ProgramItem, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  programStart: '2026-12-28',
  targets: { kcal: 2150, protein: 145, carbs: 250, fat: 60, fibre: 30 },
  katoriMl: 150,
};

const STEP: Record<Equipment, number> = { barbell: 2.5, dumbbell: 2.5, machine: 5, cable: 5, bodyweight: 2.5 };

const ex = (id: string, name: string, equipment: Equipment, main: Muscle[], helping: Muscle[] = []): Exercise => ({
  id, name, equipment, step: STEP[equipment], main, helping,
});

export const SEED_EXERCISES: Exercise[] = [
  ex('bench-press', 'Bench press', 'barbell', ['chest'], ['front delts', 'triceps']),
  ex('wide-grip-row', 'Wide-grip row', 'cable', ['back'], ['rear delts', 'biceps']),
  ex('overhead-press', 'Overhead press', 'barbell', ['front delts'], ['side delts', 'triceps']),
  ex('lat-pulldown', 'Lat pulldown', 'cable', ['back'], ['biceps']),
  ex('lateral-raise', 'Lateral raise', 'dumbbell', ['side delts']),
  ex('cable-curl', 'Cable curl', 'cable', ['biceps']),
  ex('triceps-pushdown', 'Triceps pushdown', 'cable', ['triceps']),
  ex('squat', 'Squat', 'barbell', ['quads'], ['glutes']),
  ex('romanian-deadlift', 'Romanian deadlift', 'barbell', ['hamstrings'], ['glutes', 'back']),
  ex('bulgarian-split-squat', 'Bulgarian split squat', 'dumbbell', ['quads'], ['glutes']),
  ex('leg-extension', 'Leg extension', 'machine', ['quads']),
  ex('standing-calf-raise', 'Standing calf raise', 'machine', ['calves']),
  ex('hanging-leg-raise', 'Hanging leg raise', 'bodyweight', ['abs']),
  ex('incline-dumbbell-press', 'Incline dumbbell press', 'dumbbell', ['chest'], ['front delts', 'triceps']),
  ex('machine-press', 'Machine press', 'machine', ['chest'], ['front delts', 'triceps']),
  ex('cable-crossover', 'Cable crossover', 'cable', ['chest']),
  ex('incline-dumbbell-curl', 'Incline dumbbell curl', 'dumbbell', ['biceps']),
  ex('hammer-curl', 'Hammer curl', 'dumbbell', ['biceps']),
  ex('bent-over-row', 'Bent-over row', 'barbell', ['back'], ['rear delts', 'biceps']),
  ex('neutral-grip-pulldown', 'Neutral-grip pulldown', 'cable', ['back'], ['biceps']),
  ex('close-grip-row', 'Close-grip row', 'cable', ['back'], ['biceps']),
  ex('lat-pullover', 'Lat pullover', 'cable', ['back']),
  ex('overhead-triceps-extension', 'Overhead triceps extension', 'cable', ['triceps']),
  ex('single-arm-pushdown', 'Single-arm pushdown', 'cable', ['triceps']),
  ex('leg-press', 'Leg press', 'machine', ['quads'], ['glutes']),
  ex('lying-leg-curl', 'Lying leg curl', 'machine', ['hamstrings']),
  ex('hip-thrust', 'Hip thrust', 'barbell', ['glutes'], ['hamstrings']),
  ex('seated-calf-raise', 'Seated calf raise', 'machine', ['calves']),
  ex('rear-delt-fly', 'Rear delt fly', 'dumbbell', ['rear delts']),
  ex('cable-crunch', 'Cable crunch', 'cable', ['abs']),
];

const item = (
  exerciseId: string, sets: number, repMin: number, repMax: number, restSec: number,
  extra: Partial<ProgramItem> = {},
): ProgramItem => ({ exerciseId, sets, repMin, repMax, restSec, ...extra });

const walk = (target: string, minutes = 15): CardioPlan => ({ kind: 'walk', label: 'Incline walk', target, minutes });

const day = (weekday: Weekday, title: string, items: ProgramItem[], cardio: CardioPlan[] = []): ProgramDay => ({
  weekday, title, rest: false, items, cardio,
});

export const SEED_PROGRAM: ProgramDay[] = [
  day(1, 'Upper, strength', [
    item('bench-press', 4, 4, 6, 180, { startWeight: 67.5 }),
    item('wide-grip-row', 4, 6, 8, 150),
    item('overhead-press', 3, 6, 8, 150),
    item('lat-pulldown', 3, 8, 10, 120),
    item('lateral-raise', 3, 12, 15, 75),
    item('cable-curl', 2, 10, 12, 75),
    item('triceps-pushdown', 2, 10, 12, 75),
  ], [walk('15-20 min')]),
  day(2, 'Lower, strength', [
    item('squat', 4, 4, 6, 210, { startWeight: 80 }),
    item('romanian-deadlift', 3, 6, 8, 180),
    item('bulgarian-split-squat', 2, 8, 10, 120, { per: 'leg' }),
    item('leg-extension', 3, 12, 15, 75),
    item('standing-calf-raise', 4, 8, 12, 75),
    item('hanging-leg-raise', 3, 8, 15, 75),
  ]),
  { weekday: 3, title: 'Rest', rest: true, items: [], cardio: [], note: '8,000-10,000 steps' },
  day(4, 'Chest, side delts, biceps', [
    item('incline-dumbbell-press', 4, 8, 10, 120),
    item('machine-press', 3, 8, 10, 120),
    item('cable-crossover', 3, 12, 15, 75),
    item('lateral-raise', 4, 12, 20, 75),
    item('incline-dumbbell-curl', 3, 8, 12, 75),
    item('hammer-curl', 2, 10, 12, 75),
  ], [
    { kind: 'sprints', label: 'Sprints', target: '4-6 rounds, 20-30 sec hard, 90 sec easy', rounds: 4 },
    walk('15 min, optional'),
  ]),
  day(5, 'Back, triceps', [
    item('bent-over-row', 3, 6, 8, 150),
    item('neutral-grip-pulldown', 3, 8, 10, 120),
    item('close-grip-row', 2, 10, 12, 90),
    item('lat-pullover', 2, 12, 15, 75),
    item('overhead-triceps-extension', 3, 10, 12, 75),
    item('single-arm-pushdown', 2, 12, 15, 75, { per: 'arm' }),
  ], [walk('15-20 min')]),
  day(6, 'Legs, delts, abs', [
    item('leg-press', 3, 8, 12, 150),
    item('lying-leg-curl', 4, 8, 12, 90),
    item('hip-thrust', 3, 8, 10, 120),
    item('seated-calf-raise', 3, 12, 15, 75),
    item('lateral-raise', 3, 12, 20, 75),
    item('rear-delt-fly', 4, 12, 20, 75),
    item('cable-crunch', 3, 10, 15, 75),
  ]),
  { weekday: 7, title: 'Rest', rest: true, items: [], cardio: [], note: 'Easy steps' },
];
