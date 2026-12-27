import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useRef, useState } from 'react';
import { db } from '../db/db';
import * as act from '../db/foodActions';
import type { Entry, Food, Meal, Unit } from '../db/types';
import { foodTitle, gramText, nutrientsOf, unitOptions } from '../food/nutrition';
import { rankRecents } from '../food/recents';
import { buildIndex, searchFoods } from '../food/search';
import { addDays, dayOf, type Day } from '../lib/dates';
import { Sheet } from '../ui/Sheet';
import { AmountSheet, FoodEditor, portionText, QuickAddSheet } from './FoodSheets';

const RECENT_DAYS = 60;
const RECENT_MAX = 15;
const DOUBLE_TAP_MS = 500;

interface Row {
  food: Food;
  amount: number;
  unit: Unit;
}

export function AddFoodSheet({ meal, day, katoriMl, onClose }: { meal: Meal; day: Day; katoriMl: number; onClose: () => void }) {
  const [openedAt] = useState(() => Date.now());
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Row | null>(null);
  const [sheet, setSheet] = useState<'quick' | 'new' | null>(null);
  const [added, setAdded] = useState<Entry[]>([]);
  const lastTap = useRef({ id: '', at: 0 });
  const foods = useLiveQuery(() => db.foods.toArray());
  // Ranked once per opening, so rows don't move under my thumb while I add several foods.
  const past = useLiveQuery(() => db.entries.where('date').aboveOrEqual(addDays(dayOf(openedAt), -RECENT_DAYS)).toArray()
    .then((all) => all.filter((e) => e.addedAt <= openedAt)), [openedAt]);
  const index = useMemo(() => buildIndex(foods ?? []), [foods]);
  const recents = useMemo(() => rankRecents(past ?? [], meal.id, openedAt), [past, meal.id, openedAt]);
  const usage = useMemo(() => new Map(recents.map((r) => [r.foodId, r.score])), [recents]);
  if (!foods || !past) return null;

  const byId = new Map(foods.map((f) => [f.id, f]));
  const lastUsed = new Map(recents.map((r) => [r.foodId, r]));
  const toRow = (food: Food): Row => {
    const last = lastUsed.get(food.id);
    const known = last && unitOptions(food, katoriMl).some((o) => o.unit === last.unit);
    return { food, ...(known ? { amount: last.amount, unit: last.unit } : food.usual) };
  };
  const portionOf = (r: Row): act.Portion => {
    const options = unitOptions(r.food, katoriMl);
    const o = options.find((x) => x.unit === r.unit) ?? options.at(-1)!;
    return { amount: r.amount, unit: o.unit, unitSize: o.size };
  };
  const add = async (food: Food, p: act.Portion) => {
    const e = await act.addEntry(food, p, day, meal.id);
    setAdded((a) => [...a, e]);
  };
  const addOnce = (r: Row) => {
    const now = Date.now();
    if (lastTap.current.id === r.food.id && now - lastTap.current.at < DOUBLE_TAP_MS) return;
    lastTap.current = { id: r.food.id, at: now };
    void add(r.food, portionOf(r));
  };
  const undo = (e: Entry) => { void act.removeEntry(e.id); setAdded((a) => a.filter((x) => x.id !== e.id)); };

  const recentRows = recents.flatMap((r) => byId.get(r.foodId) ?? []).slice(0, RECENT_MAX).map(toRow);
  const shown = new Set(recentRows.map((r) => r.food.id));
  const others = foods.filter((f) => !shown.has(f.id)).sort((a, b) => a.name.localeCompare(b.name)).map(toRow);
  const typed = query.trim() !== '';
  const results = typed ? searchFoods(index, query, usage).map(toRow) : [];
  const last = added.at(-1);

  const list = (rows: Row[]) => (
    <ul className="divide-y divide-line">
      {rows.map((r) => {
        const p = portionOf(r);
        const n = nutrientsOf({ ...r.food, ...p });
        return (
          <li key={r.food.id} className="flex items-center gap-2">
            <button className="min-h-14 min-w-0 flex-1 py-2 text-left" onClick={() => setPicked(r)}>
              <span className="block">{foodTitle(r.food)}</span>
              <span className="text-soft">{portionText(p.amount, p.unit, n)}, {gramText(n.protein)} protein</span>
            </button>
            <button className="btn shrink-0" aria-label={`Add ${foodTitle(r.food)}`} onClick={() => addOnce(r)}>Add</button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <Sheet title={`Add to ${meal.name}`} onClose={onClose}>
      <div className="sticky -top-4 z-10 bg-panel pb-2">
        <input className="field" type="search" aria-label="Search foods" placeholder="Search, such as dahi or roti" autoComplete="off"
          enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        {last && (
          <div className="mt-2 flex items-center justify-between gap-3" role="status">
            <span className="min-w-0 truncate text-done">Added {last.name}{added.length > 1 && `, ${added.length} foods in total`}</span>
            <button className="btn shrink-0" onClick={() => undo(last)}>Undo</button>
          </div>
        )}
      </div>
      <div className="min-h-[50dvh]">
        {typed ? (
          results.length ? list(results) : <p className="py-4 text-lg">No food matches "{query.trim()}".</p>
        ) : (
          <>
            {recentRows.length > 0 && <><h3 className="mt-2 text-soft">Recent and frequent</h3>{list(recentRows)}</>}
            <h3 className="mt-4 text-soft">{recentRows.length ? 'Other foods' : 'All foods. The ones you eat will move to the top.'}</h3>
            {list(others)}
          </>
        )}
        <div className="mt-4 flex gap-2">
          <button className="btn flex-1" onClick={() => setSheet('quick')}>Quick add</button>
          <button className="btn flex-1" onClick={() => setSheet('new')}>New food</button>
        </div>
      </div>
      {picked && (
        <AmountSheet food={picked.food} start={picked} katoriMl={katoriMl} mealName={meal.name}
          onAdd={(p) => void add(byId.get(picked.food.id) ?? picked.food, p)} onClose={() => setPicked(null)} />
      )}
      {sheet === 'quick' && (
        <QuickAddSheet mealName={meal.name} onClose={() => setSheet(null)}
          onAdd={(name, v) => void act.quickAdd(name, v, day, meal.id).then((e) => setAdded((a) => [...a, e]))} />
      )}
      {sheet === 'new' && (
        <FoodEditor startName={query.trim()} katoriMl={katoriMl} onClose={() => setSheet(null)}
          onSaved={(f) => { setQuery(f.name); setPicked({ food: f, ...f.usual }); }} />
      )}
    </Sheet>
  );
}
