import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { db, getSettings } from '../db/db';
import * as act from '../db/foodActions';
import type { Entry, FoodTargets, Meal } from '../db/types';
import { amountText, foodTitle, gramText, kcalText, nutrientsOf, totals, type Total } from '../food/nutrition';
import { addDays, dayOf, formatDay, weekdayName, weekdayOf, type Day } from '../lib/dates';
import { num } from '../lib/format';
import { useNow } from '../ui/hooks';
import { AddFoodSheet } from './FoodAdd';
import { FoodSettingsSheet } from './FoodSettings';
import { EditEntrySheet } from './FoodSheets';

const UNDO_MS = 8000;

export function Food() {
  const today = dayOf(useNow(15_000));
  // null follows today, also over midnight.
  const [picked, setPicked] = useState<Day | null>(null);
  const day = picked ?? today;
  const [adding, setAdding] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [removed, setRemoved] = useState<Entry | null>(null);
  const data = useLiveQuery(async () => ({
    day,
    entries: (await db.entries.where('date').equals(day).toArray()).sort((a, b) => a.addedAt - b.addedAt),
    meals: (await db.meals.toArray()).sort((a, b) => a.order - b.order),
    finished: (await db.foodDays.get(day))?.finished ?? false,
    settings: await getSettings(),
  }), [day]);

  useEffect(() => {
    if (!removed) return;
    const id = setTimeout(() => setRemoved(null), UNDO_MS);
    return () => clearTimeout(id);
  }, [removed]);

  if (!data) return null;
  const { meals, settings, finished } = data;
  // While another day loads, show it empty instead of showing the old day under the new date.
  const entries = data.day === day ? data.entries : [];
  const go = (d: Day) => setPicked(d === today ? null : d);
  const remove = (e: Entry) => { void act.removeEntry(e.id); setRemoved(e); };
  const mealOf = (id: string | null) => meals.find((m) => m.id === id);
  const editEntry = entries.find((e) => e.id === editing);
  const addMeal = mealOf(adding);

  return (
    <>
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <button className="btn w-12 text-2xl" aria-label="Previous day" onClick={() => go(addDays(day, -1))}>‹</button>
        <button className="min-h-12 flex-1 text-lg font-bold" aria-label={`${formatDay(day)}, go to today`} onClick={() => setPicked(null)}>
          {day === today ? 'Today' : weekdayName(weekdayOf(day))}, {formatDay(day)}
        </button>
        <button className="btn w-12 text-2xl" aria-label="Next day" onClick={() => go(addDays(day, 1))}>›</button>
        <button className="btn" onClick={() => setSettingsOpen(true)}>Settings</button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <DayTotals entries={entries} targets={settings.targets} />
        {meals.map((m) => {
          const own = entries.filter((e) => e.mealId === m.id);
          // A hidden meal still shows on days where it holds food, so the totals always add up.
          if (m.hidden && !own.length) return null;
          return <MealSection key={m.id} meal={m} entries={own} onAdd={() => setAdding(m.id)} onEdit={setEditing} onRemove={remove} />;
        })}
        <button className="btn mt-6 w-full" aria-pressed={finished} onClick={() => void act.setFinished(day, !finished)}>
          {finished ? 'Finished logging. Tap to undo' : 'Finished logging this day'}
        </button>
        <p className="mt-2 text-soft">Averages will only count finished days.</p>
      </div>
      {removed && (
        <div className="flex items-center justify-between gap-3 border-t border-line bg-raised px-4 py-2" role="status">
          <span className="min-w-0 truncate">Deleted {removed.name}</span>
          <button className="btn btn-main" onClick={() => { void act.restoreEntry(removed); setRemoved(null); }}>Undo</button>
        </div>
      )}
      {addMeal && <AddFoodSheet meal={addMeal} day={day} katoriMl={settings.katoriMl} onClose={() => setAdding(null)} />}
      {editEntry && (
        <EditEntrySheet key={editEntry.id} entry={editEntry} meals={meals.filter((m) => !m.hidden || m.id === editEntry.mealId)}
          katoriMl={settings.katoriMl} onRemove={() => remove(editEntry)} onClose={() => setEditing(null)} />
      )}
      {settingsOpen && <FoodSettingsSheet settings={settings} meals={meals} onClose={() => setSettingsOpen(false)} />}
    </>
  );
}

function DayTotals({ entries, targets }: { entries: Entry[]; targets: FoodTargets }) {
  const t = totals(entries);
  return (
    <section aria-label="Day totals" className="pt-4">
      <div className="grid grid-cols-2 gap-3">
        <Big name="kcal" total={t.kcal} target={targets.kcal} unit="" />
        <Big name="protein" total={t.protein} target={targets.protein} unit=" g" />
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3">
        {(['carbs', 'fat', 'fibre'] as const).map((k) => (
          <div key={k}>
            <dt className="text-soft">{k[0]!.toUpperCase() + k.slice(1)}</dt>
            <dd>
              {entries.length > 0 && t[k].missing === entries.length ? <span className="text-soft">Not known</span> : (
                <><span className="num text-2xl">{Math.round(t[k].sum)}</span><span className="text-soft"> of {num(targets[k])} g</span></>
              )}
              {t[k].missing > 0 && t[k].missing < entries.length && <span className="block text-sm text-soft">{t[k].missing} unknown</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Big({ name, total, target, unit }: { name: 'kcal' | 'protein'; total: Total; target: number; unit: string }) {
  const left = Math.round(target) - Math.round(total.sum);
  const fmt = (n: number) => Math.round(n).toLocaleString('en-IN');
  return (
    <div data-testid={`${name}-total`}>
      <p className="num text-6xl leading-none">{fmt(Math.abs(left))}{unit && <span className="text-3xl">{unit}</span>}</p>
      <p className="mt-1 text-lg">{name} {left < 0 ? 'over' : 'left'}</p>
      <p className="text-soft">{fmt(total.sum)} of {fmt(target)}{unit}</p>
      {total.missing > 0 && <p className="text-sm text-soft">Incomplete: {total.missing} {total.missing === 1 ? 'food has' : 'foods have'} no {name} value</p>}
    </div>
  );
}

function MealSection({ meal, entries, onAdd, onEdit, onRemove }: {
  meal: Meal; entries: Entry[]; onAdd: () => void; onEdit: (id: string) => void; onRemove: (e: Entry) => void;
}) {
  const t = totals(entries);
  return (
    <section className="mt-5" aria-label={meal.name}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold">{meal.name}</h2>
          {entries.length > 0 && <p className="text-soft">{kcalText(t.kcal.sum)}{t.kcal.missing > 0 && ' or more'}, {gramText(t.protein.sum)} protein</p>}
        </div>
        <button className="btn shrink-0" aria-label={`Add to ${meal.name}`} onClick={onAdd}>Add</button>
      </div>
      <ul className="mt-1 divide-y divide-line">
        {entries.map((e) => {
          const n = nutrientsOf(e);
          return (
            <SwipeRow key={e.id} onRemove={() => onRemove(e)}>
              <button className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left" onClick={() => onEdit(e.id)}>
                <span className="min-w-0"><span className="block">{foodTitle(e)}</span><span className="text-soft">{amountText(e.amount, e.unit)}</span></span>
                <span className="shrink-0 text-right"><span className="block">{kcalText(n.kcal)}</span><span className="text-soft">{gramText(n.protein)} protein</span></span>
              </button>
            </SwipeRow>
          );
        })}
      </ul>
    </section>
  );
}

const DELETE_AT = 110;

/** Swipe left to delete. The edit sheet has a Delete button for anyone who can't swipe. */
function SwipeRow({ children, onRemove }: { children: ReactNode; onRemove: () => void }) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const dragging = useRef(false);
  const [dx, setDx] = useState(0);
  const down = (e: PointerEvent) => { start.current = { x: e.clientX, y: e.clientY }; dragging.current = false; };
  const move = (e: PointerEvent<HTMLElement>) => {
    if (!start.current) return;
    const x = e.clientX - start.current.x;
    if (!dragging.current && Math.abs(x) > 12 && Math.abs(x) > Math.abs(e.clientY - start.current.y)) {
      dragging.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (dragging.current) setDx(Math.min(0, x));
  };
  const end = (e: PointerEvent) => {
    const far = dragging.current && start.current !== null && e.type === 'pointerup' && e.clientX - start.current.x < -DELETE_AT;
    start.current = null;
    setDx(0);
    if (far) onRemove();
  };
  return (
    <li className="relative overflow-hidden">
      {dx < 0 && <span aria-hidden className={`absolute inset-y-0 right-0 flex items-center px-4 ${dx < -DELETE_AT ? 'font-bold text-ink' : 'text-soft'}`}>Delete</span>}
      <div className="relative bg-bg" style={{ transform: `translateX(${dx}px)`, touchAction: 'pan-y' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
        onClickCapture={(e) => { if (dragging.current) { e.stopPropagation(); dragging.current = false; } }}>
        {children}
      </div>
    </li>
  );
}
