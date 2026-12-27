import type { Day, Weekday } from '../lib/dates';

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight';
export type Muscle =
  | 'chest' | 'back' | 'front delts' | 'side delts' | 'rear delts' | 'biceps' | 'triceps'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'abs';

export interface Exercise {
  id: string;
  name: string;
  equipment: Equipment;
  /** Smallest weight jump I can load, in kg (per hand for dumbbells). */
  step: number;
  main: Muscle[];
  helping: Muscle[];
  custom?: boolean;
}

export interface Target {
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  /** 'leg' or 'arm' when reps are counted per side. */
  per?: 'leg' | 'arm';
  startWeight?: number;
}

export interface ProgramItem extends Target {
  exerciseId: string;
}

export type CardioKind = 'walk' | 'sprints';

export interface CardioPlan {
  kind: CardioKind;
  label: string;
  /** Target exactly as written in the program. */
  target: string;
  minutes?: number;
  rounds?: number;
}

export interface ProgramDay {
  weekday: Weekday;
  title: string;
  rest: boolean;
  items: ProgramItem[];
  cardio: CardioPlan[];
  note?: string;
}

export interface Workout {
  id: string;
  date: Day;
  /** Which program day this session follows. It can differ from the date's weekday. */
  programDay: Weekday;
  title: string;
  status: 'active' | 'done';
  startedAt: number;
  finishedAt: number | null;
  /** Open exercise or cardio card. */
  currentId: string | null;
  note: string;
}

/** An exercise inside one workout. Keeps its own copy of the target, so program edits never change old logs. */
export interface WorkoutExercise {
  id: string;
  workoutId: string;
  order: number;
  exerciseId: string;
  /** Progress key: the same exercise on two days is tracked separately. */
  slot: string;
  date: Day;
  name: string;
  equipment: Equipment;
  step: number;
  target: Target;
  swappedFrom?: string;
  skipped: boolean;
  pain: boolean;
  note: string;
}

export interface SetRow {
  id: string;
  workoutId: string;
  workoutExerciseId: string;
  slot: string;
  exerciseId: string;
  date: Day;
  order: number;
  kind: 'warmup' | 'work';
  /** null until I change it or finish the set; the screen shows the prefill. */
  weight: number | null;
  reps: number | null;
  /** null = not answered. Never assumed. */
  repsLeft: number | null;
  doneAt: number | null;
}

export interface CardioRow {
  id: string;
  workoutId: string;
  date: Day;
  order: number;
  kind: CardioKind;
  label: string;
  target: string;
  minutes: number | null;
  incline: number | null;
  speed: number | null;
  rounds: number | null;
  doneAt: number | null;
}

export interface RestTimer {
  endsAt: number;
  setId: string;
}

export interface Settings {
  programStart: Day;
  targets: FoodTargets;
  /** Size of my katori. Katori weights that I have not set myself scale with it. */
  katoriMl: number;
}

export interface FoodTargets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

/** null = unknown. It is never counted as 0 without saying so. */
export type Nutrients = Record<keyof FoodTargets, number | null>;

export type Unit =
  | 'g' | 'ml' | 'piece' | 'katori' | 'cup' | 'glass' | 'tbsp' | 'tsp' | 'scoop' | 'pack' | 'sachet' | 'serving';
export type FoodState = 'raw' | 'dry' | 'cooked';
export type Trust = 'label' | 'database' | 'estimate' | 'mine';

export interface FoodUnit {
  unit: Unit;
  /** Grams or ml in one unit. For a katori: at the default size, unless `fixed`. */
  size: number;
  /** I typed this weight, so the katori setting no longer changes it. */
  fixed?: boolean;
  /** The weight is a typical value, not from a label. */
  about?: boolean;
}

export interface Food {
  id: string;
  name: string;
  aliases: string[];
  brand?: string;
  /** What the values are for. Raw and cooked versions are separate foods. */
  state?: FoodState;
  base: 'g' | 'ml';
  /** `values` are for this many g or ml, exactly as the source gives them. */
  per: number;
  values: Nutrients;
  /** Besides plain g or ml. */
  units: FoodUnit[];
  usual: { amount: number; unit: Unit };
  source: string;
  trust: Trust;
  diet: 'veg' | 'egg' | 'meat';
}

/** One line in the diary. It has its own copy of the food's values, so editing a food never changes past days. */
export interface Entry {
  id: string;
  date: Day;
  mealId: string;
  /** null for a quick add. */
  foodId: string | null;
  name: string;
  state?: FoodState;
  trust: Trust;
  base: 'g' | 'ml';
  per: number;
  values: Nutrients;
  amount: number;
  unit: Unit;
  unitSize: number;
  addedAt: number;
}

export interface Meal {
  id: string;
  name: string;
  order: number;
  hidden: boolean;
}

export interface FoodDay {
  date: Day;
  /** Only finished days count in averages. */
  finished: boolean;
}

export interface MetaRow {
  key: string;
  value: unknown;
}
