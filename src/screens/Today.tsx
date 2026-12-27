import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { reopenWorkout, startWorkout } from '../db/actions';
import { db, getSettings } from '../db/db';
import type { ProgramDay, Workout } from '../db/types';
import { dayOf, formatDay, weekdayName, weekdayOf, weekLabel, type Weekday } from '../lib/dates';
import { duration, num, weightLabel } from '../lib/format';
import { SetList } from '../ui/SetList';
import { Sheet } from '../ui/Sheet';
import { useNow } from '../ui/hooks';
import { SettingsSheet } from './SettingsSheet';
import { WorkoutView } from './WorkoutView';

export function Today() {
  const today = dayOf(useNow(15_000));
  const [picked, setPicked] = useState<{ on: string; day: Weekday } | null>(null);
  const [sheet, setSheet] = useState<'days' | 'settings' | null>(null);
  const data = useLiveQuery(async () => ({
    active: await db.workouts.where('status').equals('active').first(),
    doneToday: (await db.workouts.where('date').equals(today).toArray()).filter((w) => w.status === 'done'),
    program: await db.program.toArray(),
    exercises: new Map((await db.exercises.toArray()).map((e) => [e.id, e])),
    settings: await getSettings(),
  }), [today]);
  if (!data) return null;

  const { active, doneToday, program, exercises, settings } = data;
  if (active) return <WorkoutView key={active.id} workout={active} week={weekLabel(active.date, settings.programStart)} />;

  // A choice made yesterday does not carry over midnight.
  const day = picked?.on === today ? picked.day : weekdayOf(today);
  const plan = program.find((p) => p.weekday === day)!;
  const showDone = doneToday.length > 0 && picked?.on !== today;

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-soft">{weekdayName(weekdayOf(today))}, {formatDay(today)}</p>
            <p className="num text-xl text-plate">{weekLabel(today, settings.programStart)}</p>
          </div>
          <button className="btn" onClick={() => setSheet('settings')}>Settings</button>
        </div>

        {showDone ? doneToday.map((w) => <DoneSummary key={w.id} workout={w} />) : (
          <>
            {day !== weekdayOf(today) && <p className="mt-4 text-soft">{weekdayName(day)}'s session</p>}
            <h1 className="mt-4 text-3xl font-bold">{plan.title}</h1>
            {plan.rest ? <p className="mt-2 text-lg text-soft">{plan.note}</p> : <PlanList plan={plan} names={(id) => exercises.get(id)?.name ?? id} />}
          </>
        )}
      </div>
      <div className="flex gap-2 border-t border-line bg-panel p-3">
        <button className={`btn h-16 ${plan.rest || showDone ? 'flex-1' : ''}`} onClick={() => setSheet('days')}>
          {plan.rest || showDone ? 'Do another session' : 'Change day'}
        </button>
        {!plan.rest && !showDone && (
          <button className="btn btn-main h-16 flex-1 text-xl" onClick={() => void startWorkout(day)}>Start workout</button>
        )}
      </div>
      {sheet === 'days' && (
        <Sheet title="Choose a session" onClose={() => setSheet(null)}>
          <p className="mb-3 text-soft">It is saved under today's date and compared with the last time you did that session.</p>
          <div className="flex flex-col gap-2">
            {program.filter((p) => !p.rest).map((p) => (
              <button key={p.weekday} className="btn h-14 !justify-start" onClick={() => { setPicked({ on: today, day: p.weekday }); setSheet(null); }}>
                <span className="w-24 text-left text-soft">{weekdayName(p.weekday)}</span>{p.title}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {sheet === 'settings' && <SettingsSheet settings={settings} onClose={() => setSheet(null)} />}
    </>
  );
}

function PlanList({ plan, names }: { plan: ProgramDay; names: (id: string) => string }) {
  return (
    <ul className="mt-3 divide-y divide-line">
      {plan.items.map((i) => (
        <li key={i.exerciseId} className="flex items-baseline justify-between gap-3 py-3">
          <span className="text-lg">{names(i.exerciseId)}</span>
          <span className="num shrink-0 text-xl text-soft">{i.sets} × {i.repMin}-{i.repMax}{i.per ? ` per ${i.per}` : ''}</span>
        </li>
      ))}
      {plan.cardio.map((c) => (
        <li key={c.label} className="flex items-baseline justify-between gap-6 py-3">
          <span className="shrink-0 text-lg">{c.label}</span>
          <span className="text-right text-soft">{c.target}</span>
        </li>
      ))}
    </ul>
  );
}

function DoneSummary({ workout }: { workout: Workout }) {
  const data = useLiveQuery(async () => ({
    wes: (await db.workoutExercises.where('workoutId').equals(workout.id).toArray()).sort((a, b) => a.order - b.order),
    sets: (await db.sets.where('workoutId').equals(workout.id).toArray()).filter((s) => s.doneAt !== null && s.kind === 'work').sort((a, b) => a.order - b.order),
    cardio: (await db.cardio.where('workoutId').equals(workout.id).toArray()).filter((c) => c.doneAt !== null),
  }), [workout.id]);
  if (!data) return null;
  return (
    <section className="mt-5">
      <h1 className="text-3xl font-bold">{workout.title}</h1>
      <p className="mt-1 text-lg text-soft">
        Finished. {duration((workout.finishedAt ?? workout.startedAt) - workout.startedAt)}, {data.sets.length} {data.sets.length === 1 ? 'set' : 'sets'}.
      </p>
      <ul className="mt-3 divide-y divide-line">
        {data.wes.map((we) => {
          const sets = data.sets.filter((s) => s.workoutExerciseId === we.id);
          return (
            <li key={we.id} className="py-3">
              <div className="text-lg">{we.name}{we.pain && <span className="ml-2 text-base text-pain">Pain</span>}</div>
              <div className="text-soft">
                {sets.length ? <><SetList sets={sets} equipment={we.equipment} />{weightLabel(we.equipment)}</> : 'Not done'}
              </div>
              {we.note && <p className="mt-1">{we.note}</p>}
            </li>
          );
        })}
        {data.cardio.map((c) => (
          <li key={c.id} className="py-3">
            <div className="text-lg">{c.label}</div>
            <div className="text-soft">
              {[c.rounds !== null && `${c.rounds} rounds`, c.minutes !== null && `${num(c.minutes)} min`, c.incline !== null && `${num(c.incline)}% incline`, c.speed !== null && `${num(c.speed)} km/h`].filter(Boolean).join(', ')}
            </div>
          </li>
        ))}
      </ul>
      {workout.note && <p className="mt-2">{workout.note}</p>}
      <button className="btn mt-3" onClick={() => void reopenWorkout(workout.id)}>Reopen and edit</button>
    </section>
  );
}
