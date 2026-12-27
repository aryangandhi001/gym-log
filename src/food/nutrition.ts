import type { Entry, Food, FoodUnit, Nutrients, Unit } from '../db/types';

export const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'fibre'] as const;
export type NutrientKey = (typeof NUTRIENTS)[number];
export const DEFAULT_KATORI_ML = 150;

export interface UnitOption {
  unit: Unit;
  size: number;
  about: boolean;
}

export const unitSize = (u: FoodUnit, katoriMl: number) =>
  u.unit === 'katori' && !u.fixed ? (u.size * katoriMl) / DEFAULT_KATORI_ML : u.size;

/** Everyday units first, then plain g or ml. */
export function unitOptions(food: Pick<Food, 'base' | 'units'>, katoriMl: number): UnitOption[] {
  return [
    ...food.units.map((u) => ({ unit: u.unit, size: unitSize(u, katoriMl), about: !!u.about })),
    { unit: food.base, size: 1, about: false },
  ];
}

type Portion = Pick<Entry, 'per' | 'values' | 'amount' | 'unitSize'>;

export function nutrientsOf(p: Portion): Nutrients {
  const share = (p.amount * p.unitSize) / p.per;
  const of = (v: number | null) => (v === null ? null : v * share);
  return { kcal: of(p.values.kcal), protein: of(p.values.protein), carbs: of(p.values.carbs), fat: of(p.values.fat), fibre: of(p.values.fibre) };
}

export interface Total {
  sum: number;
  /** Entries with no value for this nutrient, so the real total is higher. */
  missing: number;
}

export function totals(entries: Portion[]): Record<NutrientKey, Total> {
  const out = Object.fromEntries(NUTRIENTS.map((k) => [k, { sum: 0, missing: 0 }])) as Record<NutrientKey, Total>;
  for (const e of entries) {
    const n = nutrientsOf(e);
    for (const k of NUTRIENTS) {
      const v = n[k];
      if (v === null) out[k].missing++;
      else out[k].sum += v;
    }
  }
  return out;
}

const isBase = (u: Unit) => u === 'g' || u === 'ml';

/** Keeps the quantity about the same when I change the unit: 105 g of roti becomes 3 pieces. */
export function convertAmount(amount: number, from: UnitOption, to: UnitOption): number {
  if (from.unit === to.unit) return amount;
  const inBase = amount * from.size;
  return isBase(to.unit) ? Math.round(inBase) : Math.max(0.5, Math.round((inBase / to.size) * 2) / 2);
}

export function amountStep(unit: Unit): number {
  if (unit === 'g') return 5;
  if (unit === 'ml') return 25;
  return unit === 'piece' ? 1 : 0.5;
}

const PLURAL: Partial<Record<Unit, string>> = {
  piece: 'pieces', cup: 'cups', glass: 'glasses', scoop: 'scoops', pack: 'packs', sachet: 'sachets', serving: 'servings', katori: 'katoris',
};

const short = (n: number) => String(Math.round(n * 100) / 100);

export const amountText = (amount: number, unit: Unit) =>
  `${short(amount)} ${amount > 1 ? (PLURAL[unit] ?? unit) : unit}`;

export const foodTitle = (f: Pick<Food, 'name' | 'state'>) => (f.state ? `${f.name}, ${f.state}` : f.name);

export const kcalText = (v: number | null) => (v === null ? 'kcal not known' : `${Math.round(v).toLocaleString('en-IN')} kcal`);
export const gramText = (v: number | null) => (v === null ? '–' : `${short(Math.round(v * 10) / 10)} g`);
