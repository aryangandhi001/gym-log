import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../db/db';
import * as act from '../db/foodActions';
import type { Entry, Food, FoodState, FoodUnit, Meal, Nutrients, Unit } from '../db/types';
import {
  amountStep, amountText, convertAmount, foodTitle, gramText, kcalText, NUTRIENTS, nutrientsOf, unitOptions, unitSize, type UnitOption,
} from '../food/nutrition';
import { num } from '../lib/format';
import { Sheet } from '../ui/Sheet';
import { Stepper } from '../ui/Stepper';

const TRUST = { label: 'From the label', database: 'From a database', estimate: 'Estimate', mine: 'My own values' } as const;

/** Says exactly what the numbers are for, such as "Estimate. 120 kcal per 150 g, cooked." */
export function Basis({ food }: { food: Pick<Food, 'trust' | 'per' | 'base' | 'state' | 'values'> }) {
  return <p className="text-soft">{TRUST[food.trust]}. {kcalText(food.values.kcal)} per {num(food.per)} {food.base}{food.state && `, ${food.state}`}.</p>;
}

function AmountPicker({ options, value, onChange }: {
  options: UnitOption[]; value: act.Portion; onChange: (p: act.Portion) => void;
}) {
  const current: UnitOption = options.find((o) => o.unit === value.unit) ?? { unit: value.unit, size: value.unitSize, about: false };
  const isBase = value.unit === 'g' || value.unit === 'ml';
  const setAmount = (amount: number) => onChange({ ...value, amount: Math.round(amount * 100) / 100 });
  return (
    <>
      {options.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Unit">
          {options.map((o) => (
            <button key={o.unit} aria-pressed={o.unit === value.unit} className={`btn ${o.unit === value.unit ? 'btn-main' : ''}`}
              onClick={() => onChange({ unit: o.unit, unitSize: o.size, amount: convertAmount(value.amount, { ...current, size: value.unitSize }, o) })}>
              {o.unit}
            </button>
          ))}
        </div>
      )}
      <Stepper name="amount" label={value.unit} value={value.amount} step={amountStep(value.unit)} max={5000} decimal
        onNudge={(d) => setAmount(value.amount + d)} onSet={setAmount} />
      {!isBase && value.unit !== 'serving' && (
        <p className="text-center text-soft">
          1 {value.unit} is {current.about ? 'about ' : ''}{num(value.unitSize)} {options.at(-1)!.unit}
        </p>
      )}
    </>
  );
}

function Preview({ n }: { n: Nutrients }) {
  return (
    <dl className="my-3 grid grid-cols-4 gap-2 text-center">
      <div><dt className="text-soft">kcal</dt><dd className="num text-2xl">{n.kcal === null ? '–' : Math.round(n.kcal)}</dd></div>
      {(['protein', 'carbs', 'fat'] as const).map((k) => (
        <div key={k}><dt className="text-soft">{k[0]!.toUpperCase() + k.slice(1)}</dt><dd className="num text-2xl">{gramText(n[k])}</dd></div>
      ))}
    </dl>
  );
}

export function AmountSheet({ food, start, katoriMl, mealName, onAdd, onClose }: {
  food: Food; start: { amount: number; unit: Unit }; katoriMl: number; mealName: string; onAdd: (p: act.Portion) => void; onClose: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const live = useLiveQuery(() => db.foods.get(food.id), [food.id]) ?? food;
  const options = unitOptions(live, katoriMl);
  const [choice, setChoice] = useState<{ amount: number; unit: Unit }>(start);
  // Looked up on every render, so a unit weight I just corrected is used at once.
  const option = options.find((o) => o.unit === choice.unit) ?? options.at(-1)!;
  const portion: act.Portion = { amount: choice.amount, unit: option.unit, unitSize: option.size };
  return (
    <Sheet title={foodTitle(live)} onClose={onClose}>
      <Basis food={live} />
      <AmountPicker options={options} value={portion} onChange={(p) => setChoice({ amount: p.amount, unit: p.unit })} />
      <Preview n={nutrientsOf({ ...live, ...portion })} />
      <button className="btn btn-main h-16 w-full text-lg" disabled={portion.amount <= 0} onClick={() => { onAdd(portion); onClose(); }}>Add to {mealName}</button>
      <button className="btn mt-3 w-full" onClick={() => setEditing(true)}>Edit this food's values</button>
      {editing && <FoodEditor food={live} katoriMl={katoriMl} onClose={() => setEditing(false)} />}
    </Sheet>
  );
}

export function EditEntrySheet({ entry, meals, katoriMl, onRemove, onClose }: {
  entry: Entry; meals: Meal[]; katoriMl: number; onRemove: () => void; onClose: () => void;
}) {
  const food = useLiveQuery(async () => (entry.foodId ? await db.foods.get(entry.foodId) : undefined), [entry.foodId]);
  const [portion, setPortion] = useState<act.Portion>({ amount: entry.amount, unit: entry.unit, unitSize: entry.unitSize });
  const [mealId, setMealId] = useState(entry.mealId);
  // The unit weight stored with the entry wins over today's weight for that unit.
  const options: UnitOption[] = entry.foodId === null ? [{ unit: 'serving', size: 1, about: false }]
    : unitOptions({ base: entry.base, units: food?.base === entry.base ? food.units : [] }, katoriMl)
      .map((o) => (o.unit === entry.unit ? { ...o, size: entry.unitSize } : o));
  if (!options.some((o) => o.unit === entry.unit)) options.unshift({ unit: entry.unit, size: entry.unitSize, about: false });
  return (
    <Sheet title={foodTitle(entry)} onClose={onClose}>
      {entry.foodId !== null && <Basis food={entry} />}
      <AmountPicker options={options} value={portion} onChange={setPortion} />
      <Preview n={nutrientsOf({ ...entry, ...portion })} />
      <label>
        <span className="mb-1 block text-soft">Meal</span>
        <select className="field" value={mealId} onChange={(e) => setMealId(e.target.value)}>
          {meals.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </label>
      <div className="mt-4 flex gap-2">
        <button className="btn h-16" onClick={() => { onRemove(); onClose(); }}>Delete</button>
        <button className="btn btn-main h-16 flex-1 text-lg" disabled={portion.amount <= 0}
          onClick={() => { void act.patchEntry(entry.id, { ...portion, mealId }); onClose(); }}>Save</button>
      </div>
    </Sheet>
  );
}

/** '' = unknown, undefined = not a number. Accepts a comma as the decimal mark. */
const parse = (s: string): number | null | undefined => {
  const t = s.trim().replace(',', '.');
  if (!t) return null;
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Number(t) : undefined;
};

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (s: string) => void }) {
  const bad = parse(value) === undefined;
  return (
    <label className="min-w-0 flex-1">
      <span className="mb-1 block text-soft">{label}</span>
      <input className="field" inputMode="decimal" value={value} aria-invalid={bad} onChange={(e) => onChange(e.target.value)} />
      {bad && <span className="text-sm">Type a number</span>}
    </label>
  );
}

const NAMES = { kcal: 'kcal', protein: 'Protein, g', carbs: 'Carbs, g', fat: 'Fat, g', fibre: 'Fibre, g' } as const;
type Draft = Record<keyof Nutrients, string>;
const toDraft = (v: Nutrients | undefined) =>
  Object.fromEntries(NUTRIENTS.map((k) => [k, v?.[k] == null ? '' : num(v[k])])) as Draft;
const parseDraft = (d: Draft) => Object.fromEntries(NUTRIENTS.map((k) => [k, parse(d[k])])) as Record<keyof Nutrients, number | null | undefined>;

function NutrientFields({ draft, onChange }: { draft: Draft; onChange: (d: Draft) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {NUTRIENTS.map((k) => <NumberField key={k} label={NAMES[k]} value={draft[k]} onChange={(s) => onChange({ ...draft, [k]: s })} />)}
    </div>
  );
}

const complete = (v: ReturnType<typeof parseDraft>): v is Nutrients => Object.values(v).every((x) => x !== undefined);

export function QuickAddSheet({ mealName, onAdd, onClose }: { mealName: string; onAdd: (name: string, v: Nutrients) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [draft, setDraft] = useState(() => toDraft(undefined));
  const v = parseDraft(draft);
  return (
    <Sheet title="Quick add" onClose={onClose}>
      <p className="mb-3 text-soft">For food you can't find. Leave a value empty if you don't know it.</p>
      <label className="mb-3 block">
        <span className="mb-1 block text-soft">Name (optional)</span>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <NutrientFields draft={draft} onChange={setDraft} />
      <button className="btn btn-main mt-4 h-16 w-full text-lg" disabled={!complete(v) || v.kcal === null}
        onClick={() => { if (complete(v)) { onAdd(name, v); onClose(); } }}>Add to {mealName}</button>
    </Sheet>
  );
}

const EXTRA_UNITS: Unit[] = ['piece', 'katori', 'cup', 'glass', 'tbsp', 'tsp', 'scoop', 'pack', 'sachet'];
const STATES: [string, string][] = [['', 'Does not matter'], ['raw', 'Raw'], ['dry', 'Dry'], ['cooked', 'Cooked']];

export function FoodEditor({ food, startName = '', katoriMl, onSaved, onClose }: {
  food?: Food; startName?: string; katoriMl: number; onSaved?: (f: Food) => void; onClose: () => void;
}) {
  const [name, setName] = useState(food?.name ?? startName);
  const [aliases, setAliases] = useState(food?.aliases.join(', ') ?? '');
  const [state, setState] = useState<string>(food?.state ?? '');
  const [base, setBase] = useState<'g' | 'ml'>(food?.base ?? 'g');
  const [per, setPer] = useState(num(food?.per ?? 100));
  const [draft, setDraft] = useState(() => toDraft(food?.values));
  const [fromPack, setFromPack] = useState(food?.trust === 'label');
  const [units, setUnits] = useState(() => (food?.units ?? []).map((u) => ({ u, text: num(unitSize(u, katoriMl)), touched: false })));
  const v = parseDraft(draft);
  const perN = parse(per);
  const unitsOk = units.every((x) => (parse(x.text) ?? 0) > 0);
  const ok = name.trim() !== '' && complete(v) && !!perN && unitsOk;
  const free = EXTRA_UNITS.filter((x) => !units.some((y) => y.u.unit === x));

  const save = () => {
    if (!ok || !complete(v) || !perN) return;
    const valuesChanged = !food || perN !== food.per || base !== food.base || NUTRIENTS.some((k) => v[k] !== food.values[k]);
    const trustChanged = !!food && fromPack !== (food.trust === 'label');
    const trust = valuesChanged || trustChanged ? (fromPack ? 'label' : 'mine') : food.trust;
    const saved: Food = {
      id: food?.id ?? act.newFoodId(), name: name.trim(), aliases: aliases.split(',').map((a) => a.trim()).filter(Boolean),
      base, per: perN, values: v, trust, diet: food?.diet ?? 'veg',
      units: units.map(({ u, text, touched }): FoodUnit => (touched ? { unit: u.unit, size: parse(text)!, fixed: true } : u)),
      usual: food && food.base === base ? food.usual : { amount: 100, unit: base },
      source: food && trust === food.trust && !valuesChanged ? food.source : fromPack ? 'Typed from the pack' : 'Typed by me',
      ...(food?.brand && { brand: food.brand }), ...(state && { state: state as FoodState }),
    };
    void act.saveFood(saved).then(() => { onSaved?.(saved); onClose(); });
  };

  return (
    <Sheet title={food ? `Edit ${food.name}` : 'New food'} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-soft">{food ? 'Changes count from now on. Days you already logged stay as they are.' : 'Leave a value empty if you don\'t know it.'}</p>
        <label><span className="mb-1 block text-soft">Name</span><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label><span className="mb-1 block text-soft">Other names, with commas</span><input className="field" value={aliases} onChange={(e) => setAliases(e.target.value)} /></label>
        <label>
          <span className="mb-1 block text-soft">Values are for this food</span>
          <select className="field" value={state} onChange={(e) => setState(e.target.value)}>{STATES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        </label>
        <div className="flex gap-3">
          <NumberField label="Values are per" value={per} onChange={setPer} />
          <label className="flex-1">
            <span className="mb-1 block text-soft">Measured in</span>
            <select className="field" value={base} onChange={(e) => setBase(e.target.value as 'g' | 'ml')}><option value="g">g</option><option value="ml">ml</option></select>
          </label>
        </div>
        <NutrientFields draft={draft} onChange={setDraft} />
        <label className="flex min-h-12 items-center gap-3">
          <input type="checkbox" className="size-6" checked={fromPack} onChange={(e) => setFromPack(e.target.checked)} />
          These values are from the pack
        </label>
        <div>
          <h3 className="mb-2 font-bold">Weight of one unit, in {base}</h3>
          {units.map((x, i) => (
            <div key={x.u.unit} className="mb-2 flex items-end gap-2">
              <NumberField label={x.u.unit} value={x.text} onChange={(text) => setUnits(units.map((y, j) => (j === i ? { ...y, text, touched: true } : y)))} />
              <button className="btn" aria-label={`Remove ${x.u.unit}`} onClick={() => setUnits(units.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          {free.length > 0 && (
            <select className="field" aria-label="Add a unit" value="" onChange={(e) => setUnits([...units, { u: { unit: e.target.value as Unit, size: 0 }, text: '', touched: true }])}>
              <option value="" disabled>Add a unit</option>
              {free.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          )}
        </div>
        <button className="btn btn-main h-16 text-lg" disabled={!ok} onClick={save}>Save food</button>
      </div>
    </Sheet>
  );
}

export const portionText = (amount: number, unit: Unit, n: Nutrients) => `${amountText(amount, unit)}, ${kcalText(n.kcal)}`;
