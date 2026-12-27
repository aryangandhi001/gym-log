import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import * as act from '../db/actions';
import { db } from '../db/db';
import type { Equipment, SetRow, Workout, WorkoutExercise } from '../db/types';
import { weightLabel } from '../lib/format';
import { RepsLeft, Stepper } from '../ui/Stepper';
import { Sheet } from '../ui/Sheet';

export function EditSet({ set, we, onClose }: { set: SetRow; we: WorkoutExercise; onClose: () => void }) {
  const done = set.doneAt !== null;
  return (
    <Sheet title={`${we.name}, ${set.kind === 'warmup' ? 'warm-up' : 'set'}`} onClose={onClose}>
      {done ? (
        <>
          <Stepper name="weight" label={weightLabel(we.equipment)} value={set.weight} step={we.step} max={500} decimal
            onNudge={(d) => void act.nudgeSet(set.id, 'weight', d, set.weight)} onSet={(n) => void act.patchSet(set.id, { weight: n })} />
          <Stepper name="reps" label={we.target.per ? `reps per ${we.target.per}` : 'reps'} value={set.reps} step={1} min={1} max={100}
            onNudge={(d) => void act.nudgeSet(set.id, 'reps', d, set.reps)} onSet={(n) => void act.patchSet(set.id, { reps: n })} />
          {set.kind === 'work' && (
            <div className="mt-3">
              <p className="mb-1 text-soft">Reps left</p>
              <RepsLeft value={set.repsLeft} onPick={(n) => void act.patchSet(set.id, { repsLeft: n })} />
            </div>
          )}
        </>
      ) : <p className="text-soft">This set is not done yet. Log it with the buttons at the bottom of the workout.</p>}
      <div className="mt-4 flex gap-2">
        {done && <button className="btn flex-1" onClick={() => { void act.undoSet(set.id); onClose(); }}>Mark as not done</button>}
        <button className="btn flex-1" onClick={() => { void act.removeSet(set.id); onClose(); }}>Remove set</button>
      </div>
    </Sheet>
  );
}

export function NoteSheet({ title, value, onSave, onClose }: { title: string; value: string; onSave: (s: string) => void; onClose: () => void }) {
  const [text, setText] = useState(value);
  return (
    <Sheet title={title} onClose={onClose}>
      {/* Saved on every key, so a closed app loses nothing. */}
      <textarea className="field" rows={4} aria-label="Note" placeholder="Note for this exercise" value={text}
        onChange={(e) => { setText(e.target.value); onSave(e.target.value); }} />
    </Sheet>
  );
}

const EQUIPMENT: Equipment[] = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'];

export function SwapSheet({ we, inUse, onClose }: { we: WorkoutExercise; inUse: string[]; onClose: () => void }) {
  const all = useLiveQuery(() => db.exercises.toArray());
  const [name, setName] = useState('');
  const [equipment, setEquipment] = useState<Equipment>('machine');
  const from = all?.find((e) => e.id === we.exerciseId);
  const options = (all ?? []).filter((e) => !inUse.includes(e.id));
  const same = options.filter((e) => e.main.some((m) => from?.main.includes(m)));
  const rest = options.filter((e) => !same.includes(e));
  const pick = (e: (typeof options)[number]) => { void act.swapExercise(we.id, e); onClose(); };
  const list = (title: string, items: typeof options) => items.length > 0 && (
    <section className="mb-4">
      <h3 className="mb-2 text-soft">{title}</h3>
      <div className="flex flex-col gap-2">
        {items.map((e) => <button key={e.id} className="btn !justify-start" onClick={() => pick(e)}>{e.name}</button>)}
      </div>
    </section>
  );
  return (
    <Sheet title={`Swap ${we.name}`} onClose={onClose}>
      <p className="mb-3 text-soft">Today only. Finished sets stay with {we.name}.</p>
      {list('Same muscle', same)}
      <section className="mb-4">
        <h3 className="mb-2 text-soft">New exercise</h3>
        <input className="field" aria-label="Exercise name" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="mt-2 flex gap-2">
          <select className="field flex-1" aria-label="Equipment" value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
            {EQUIPMENT.map((x) => <option key={x} value={x}>{x[0]!.toUpperCase() + x.slice(1)}</option>)}
          </select>
          <button className="btn btn-main" disabled={!name.trim()} onClick={() => void act.createExercise(name, equipment, from).then(pick)}>Use it</button>
        </div>
      </section>
      {list('Other exercises', rest)}
    </Sheet>
  );
}

export function ConfirmFinish({ workout, done, total, openCardio, onClose }: {
  workout: Workout; done: number; total: number; openCardio: string[]; onClose: () => void;
}) {
  const [note, setNote] = useState(workout.note);
  const [sure, setSure] = useState(false);
  return (
    <Sheet title="Finish workout" onClose={onClose}>
      <p className="text-lg">{done} of {total} sets done.</p>
      {openCardio.length > 0 && <p className="text-soft">Cardio not logged: {openCardio.join(', ')}.</p>}
      <textarea className="field mt-3" rows={2} aria-label="Workout note" placeholder="Workout note" value={note}
        onChange={(e) => { setNote(e.target.value); void db.workouts.update(workout.id, { note: e.target.value }); }} />
      <button className="btn btn-main mt-3 h-16 w-full text-xl" onClick={() => void act.finishWorkout(workout.id, note)}>Finish and save</button>
      <button className={`btn mt-3 w-full ${sure ? 'text-pain' : ''}`} onClick={() => (sure ? void act.discardWorkout(workout.id) : setSure(true))}>
        {sure ? 'Tap again to delete this workout and its sets' : 'Delete workout'}
      </button>
    </Sheet>
  );
}
