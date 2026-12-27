import { useState } from 'react';
import { db, saveSettings } from '../db/db';
import * as act from '../db/foodActions';
import type { FoodTargets, Meal, Settings } from '../db/types';
import { NUTRIENTS } from '../food/nutrition';
import { num } from '../lib/format';
import { Sheet } from '../ui/Sheet';

const LABEL: Record<keyof FoodTargets, string> = { kcal: 'kcal', protein: 'Protein, g', carbs: 'Carbs, g', fat: 'Fat, g', fibre: 'Fibre, g' };

/** Saves each valid number as I type. An empty or wrong value is simply not saved. */
function SavedNumber({ label, value, onSave }: { label: string; value: number; onSave: (n: number) => void }) {
  const [text, setText] = useState(num(value));
  const valid = (s: string) => /^\d+(\.\d+)?$/.test(s) && Number(s) > 0;
  return (
    <label>
      <span className="mb-1 block text-soft">{label}</span>
      <input className="field" inputMode="decimal" value={text} aria-invalid={!valid(text)}
        onChange={(e) => { setText(e.target.value); if (valid(e.target.value)) onSave(Number(e.target.value)); }}
        onBlur={() => { if (!valid(text)) setText(num(value)); }} />
    </label>
  );
}

function MealRow({ meal }: { meal: Meal }) {
  const [name, setName] = useState(meal.name);
  return (
    <div className="flex gap-2">
      <input className="field flex-1" aria-label={`Name of ${meal.name}`} value={name}
        onChange={(e) => { setName(e.target.value); if (e.target.value.trim()) void db.meals.update(meal.id, { name: e.target.value.trim() }); }}
        onBlur={() => { if (!name.trim()) setName(meal.name); }} />
      <button className="btn w-20" aria-label={`${meal.hidden ? 'Show' : 'Hide'} ${meal.name}`}
        onClick={() => void db.meals.update(meal.id, { hidden: !meal.hidden })}>{meal.hidden ? 'Show' : 'Hide'}</button>
    </div>
  );
}

export function FoodSettingsSheet({ settings, meals, onClose }: { settings: Settings; meals: Meal[]; onClose: () => void }) {
  const [name, setName] = useState('');
  return (
    <Sheet title="Food settings" onClose={onClose}>
      <h3 className="mb-2 font-bold">Daily targets</h3>
      <div className="grid grid-cols-2 gap-3">
        {NUTRIENTS.map((k) => (
          <SavedNumber key={k} label={LABEL[k]} value={settings.targets[k]}
            onSave={(n) => void saveSettings((s) => ({ targets: { ...s.targets, [k]: n } }))} />
        ))}
      </div>
      <h3 className="mt-6 mb-2 font-bold">Katori</h3>
      <SavedNumber label="Size of my katori, ml" value={settings.katoriMl} onSave={(katoriMl) => void saveSettings({ katoriMl })} />
      <p className="mt-1 text-soft">Used for new entries. A katori weight you typed for a food stays as it is.</p>
      <h3 className="mt-6 mb-2 font-bold">Meals</h3>
      <div className="flex flex-col gap-2">
        {meals.map((m) => <MealRow key={m.id} meal={m} />)}
        <div className="flex gap-2">
          <input className="field flex-1" aria-label="New meal" placeholder="New meal" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn w-20" disabled={!name.trim()} onClick={() => void act.addMeal(name).then(() => setName(''))}>Add</button>
        </div>
      </div>
    </Sheet>
  );
}
