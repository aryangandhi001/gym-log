import { describe, expect, it } from 'vitest';
import { SEED_FOODS } from '../db/foodSeed';
import type { Entry, Food, Unit } from '../db/types';
import { convertAmount, nutrientsOf, totals, unitOptions } from './nutrition';
import { rankRecents } from './recents';
import { buildIndex, searchFoods } from './search';

const food = (id: string) => SEED_FOODS.find((f) => f.id === id)!;
const portion = (id: string, amount: number, unit: Unit, katoriMl = 150) => {
  const f = food(id);
  return { ...f, amount, unit, unitSize: unitOptions(f, katoriMl).find((o) => o.unit === unit)!.size };
};

describe('nutrition', () => {
  it('adds up my test day: 1,204 kcal and 67.75 g protein', () => {
    const t = totals([portion('amul-malai-paneer', 200, 'g'), portion('pintola-hp-oats', 75, 'g'), portion('amul-taaza', 300, 'ml'), portion('oil', 2, 'tsp')]);
    expect(t.kcal.sum).toBeCloseTo(1204, 6);
    expect(t.protein.sum).toBeCloseTo(67.75, 6);
    expect(t.kcal.missing).toBe(0);
  });
  it('counts unknown values as missing, not as zero', () => {
    const t = totals([portion('amul-whey', 1, 'sachet'), portion('banana', 1, 'piece')]);
    expect(t.kcal).toEqual({ sum: 105, missing: 1 });
    expect(t.fibre.missing).toBe(2);
    expect(nutrientsOf(portion('amul-whey', 1, 'sachet')).kcal).toBeNull();
  });
  it('gives the listed values for one unit', () => {
    expect(nutrientsOf(portion('roti', 1, 'piece')).kcal).toBe(100);
    expect(nutrientsOf(portion('almonds', 10, 'piece')).kcal).toBeCloseTo(70, 6);
    expect(nutrientsOf(portion('amul-hp-milk', 1, 'pack')).protein).toBe(35);
    expect(nutrientsOf(portion('oil', 1, 'tbsp')).fat).toBe(15);
  });
  it('scales a katori with my setting, unless I set the weight myself', () => {
    expect(nutrientsOf(portion('dal', 1, 'katori', 200)).kcal).toBeCloseTo(160, 6);
    const fixed: Food = { ...food('dal'), units: [{ unit: 'katori', size: 180, fixed: true }] };
    expect(unitOptions(fixed, 200)[0]!.size).toBe(180);
  });
  it('converts between units', () => {
    const piece = { unit: 'piece', size: 35, about: false } as const;
    const g = { unit: 'g', size: 1, about: false } as const;
    expect(convertAmount(2, piece, g)).toBe(70);
    expect(convertAmount(105, g, piece)).toBe(3);
    expect(convertAmount(5, g, piece)).toBe(0.5);
  });
  it('always says raw, dry or cooked where it changes the numbers', () => {
    for (const id of ['dal', 'rice', 'rolled-oats', 'pintola-hp-oats', 'soya-chunks', 'amul-malai-paneer', 'amul-hp-paneer', 'rajma-chole'])
      expect(food(id).state, id).toBeDefined();
  });
  it('has unique ids and a usual unit that exists', () => {
    expect(new Set(SEED_FOODS.map((f) => f.id)).size).toBe(35);
    for (const f of SEED_FOODS) expect(unitOptions(f, 150).some((o) => o.unit === f.usual.unit), f.id).toBe(true);
  });
});

describe('search', () => {
  const index = buildIndex(SEED_FOODS);
  const ids = (q: string) => searchFoods(index, q).map((f) => f.id);
  it.each([
    ['dahi', 'curd'], ['chapati', 'roti'], ['phulka', 'roti'], ['panner', 'amul-malai-paneer'], ['chickpea', 'roasted-chana'],
    ['soyabean chunks', 'soya-chunks'], ['kela', 'banana'], ['bananna', 'banana'], ['chawal', 'rice'], ['anda', 'whole-egg'], ['pintola', 'pintola-hp-oats'],
  ])('finds %s', (q, id) => expect(ids(q)).toContain(id));
  it('puts the obvious food first', () => {
    expect(ids('roti')[0]).toBe('roti');
    expect(ids('dal')[0]).toBe('dal');
    expect(ids('ric')[0]).toBe('rice');
    expect(ids('soya')[0]).toBe('soya-chunks');
  });
  it('needs every word to match and finds nothing for nonsense', () => {
    expect(ids('amul paneer')).toEqual(expect.arrayContaining(['amul-malai-paneer', 'amul-hp-paneer']));
    expect(ids('amul paneer')).toHaveLength(2);
    expect(ids('xyzzy')).toEqual([]);
    expect(ids('  ')).toEqual([]);
  });
  it('is fast with 2,500 foods', () => {
    const big = buildIndex(Array.from({ length: 2500 }, (_, i) => ({ ...SEED_FOODS[i % SEED_FOODS.length]!, id: String(i) })));
    searchFoods(big, 'warm up');
    const t = performance.now();
    searchFoods(big, 'pannere cookde');
    // A mid-range phone is several times slower than this machine.
    expect(performance.now() - t).toBeLessThan(50);
  });
});

describe('recents', () => {
  const at = (iso: string) => Date.parse(`${iso}+05:30`);
  const e = (foodId: string | null, mealId: string, iso: string, amount = 1): Entry => ({
    id: iso + foodId, date: iso.slice(0, 10), mealId, foodId, name: '', trust: 'estimate', base: 'g', per: 100,
    values: food('dal').values, amount, unit: 'g', unitSize: 1, addedAt: at(iso),
  });
  const now = at('2027-01-05T08:00:00');
  it('prefers foods from this meal and keeps the amount I use there', () => {
    const r = rankRecents([
      e('whey', 'post-workout', '2027-01-04T19:00:00'), e('oats', 'breakfast', '2027-01-03T08:10:00', 75),
      e('oats', 'snacks', '2027-01-04T17:00:00', 30), e(null, 'breakfast', '2027-01-04T08:00:00'),
    ], 'breakfast', now);
    expect(r.map((x) => x.foodId)).toEqual(['oats', 'whey']);
    expect(r[0]!.amount).toBe(75);
  });
  it('ranks something eaten often above something eaten once', () => {
    const r = rankRecents([
      e('egg', 'breakfast', '2027-01-02T08:00:00'), e('egg', 'breakfast', '2027-01-03T08:00:00'), e('poha', 'breakfast', '2027-01-04T08:00:00'),
    ], 'breakfast', now);
    expect(r[0]!.foodId).toBe('egg');
  });
  it('treats 23:30 and 00:30 as near each other', () => {
    const r = rankRecents([e('a', 'x', '2027-01-04T12:00:00'), e('b', 'x', '2027-01-03T23:30:00')], 'x', at('2027-01-05T00:30:00'));
    expect(r[0]!.foodId).toBe('b');
  });
});
