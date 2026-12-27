import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { prefillWarmup, prefillWork, type Prefill } from '../coach/prefill';
import * as act from '../db/actions';
import { db } from '../db/db';
import type { CardioRow, RestTimer, SetRow, Workout, WorkoutExercise } from '../db/types';
import { formatDay } from '../lib/dates';
import { clock, duration, setText, weightLabel, weightText } from '../lib/format';
import { RepsLeft, Stepper } from '../ui/Stepper';
import { SetList } from '../ui/SetList';
import { useNow, useWakeLock } from '../ui/hooks';
import { ConfirmFinish, EditSet, NoteSheet, SwapSheet } from './WorkoutSheets';

type Last = Awaited<ReturnType<typeof act.lastSession>>;
type SheetState =
  | { kind: 'set'; id: string } | { kind: 'note'; id: string } | { kind: 'swap'; id: string } | { kind: 'finish' } | null;

/** Ignore a second Done tap this soon after the first, or it would log the next set too. */
const DOUBLE_TAP_MS = 600;
const MAX_KG = 500;

export function WorkoutView({ workout, week }: { workout: Workout; week: string }) {
  useWakeLock();
  const [sheet, setSheet] = useState<SheetState>(null);
  const data = useLiveQuery(async () => {
    const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order;
    const wes = (await db.workoutExercises.where('workoutId').equals(workout.id).toArray()).sort(byOrder);
    return {
      wes,
      sets: (await db.sets.where('workoutId').equals(workout.id).toArray()).sort(byOrder),
      cardio: (await db.cardio.where('workoutId').equals(workout.id).toArray()).sort(byOrder),
      last: new Map<string, Last>(await Promise.all(wes.map(async (w) => [w.id, await act.lastSession(w.slot, workout.id)] as const))),
      timer: (await db.meta.get('timer'))?.value as RestTimer | undefined,
    };
  }, [workout.id]);

  const currentId = workout.currentId;
  const loaded = data !== undefined;
  useEffect(() => {
    if (loaded && currentId) document.getElementById(`card-${currentId}`)?.scrollIntoView({ block: 'start' });
  }, [currentId, loaded]);

  if (!data) return null;
  const { wes, sets, cardio, last, timer } = data;
  const setsOf = (id: string) => sets.filter((s) => s.workoutExerciseId === id);
  const counted = wes.filter((w) => !w.skipped).flatMap((w) => setsOf(w.id)).filter((s) => s.kind === 'work');
  const doneCount = counted.filter((s) => s.doneAt !== null).length;
  const current = wes.find((w) => w.id === currentId && !w.skipped);
  const nextSet = current && setsOf(current.id).find((s) => s.doneAt === null);
  // Ask about the newest set even when no rest follows, such as the last set of the day.
  const justDone = sets.reduce<SetRow | undefined>((a, s) => (s.doneAt !== null && s.doneAt >= (a?.doneAt ?? 0) ? s : a), undefined);
  const editing = sheet?.kind === 'set' ? sets.find((s) => s.id === sheet.id) : undefined;
  const noting = sheet?.kind === 'note' ? wes.find((w) => w.id === sheet.id) : undefined;
  const swapping = sheet?.kind === 'swap' ? wes.find((w) => w.id === sheet.id) : undefined;
  const close = () => setSheet(null);

  return (
    <>
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-2">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold">{workout.title}</h1>
          <p className="text-sm text-soft">{week}, {formatDay(workout.date)}, <Elapsed from={workout.startedAt} /></p>
        </div>
        <p className="num shrink-0 text-2xl" aria-label={`${doneCount} of ${counted.length} sets done`}>{doneCount}<span className="text-soft">/{counted.length}</span></p>
      </header>

      <div className="min-h-0 flex-1 scroll-pt-2 overflow-y-auto px-3 pt-2 pb-6">
        {wes.map((we) => (
          <ExerciseCard key={we.id} we={we} sets={setsOf(we.id)} last={last.get(we.id) ?? null} open={we.id === currentId}
            activeSetId={nextSet?.id} workoutId={workout.id} onSheet={setSheet} />
        ))}
        {cardio.map((c) => <CardioCard key={c.id} row={c} open={c.id === currentId} workoutId={workout.id} />)}
        <button className="btn mt-4 h-14 w-full" onClick={() => setSheet({ kind: 'finish' })}>Finish workout</button>
      </div>

      <section aria-label="Current set" className="border-t border-line bg-panel px-3 py-2 empty:hidden">
        {timer && <RestBar timer={timer} />}
        {justDone?.kind === 'work' && justDone.repsLeft === null && (
          <div className="mb-2">
            <p className="mb-1 text-sm text-soft">Last set, {justDone.reps} reps: how many were left?</p>
            <RepsLeft value={null} onPick={(n) => void act.patchSet(justDone.id, { repsLeft: n })} />
          </div>
        )}
        {current && nextSet ? (
          <SetLogger key={nextSet.id} we={current} set={nextSet} siblings={setsOf(current.id)} last={last.get(current.id)?.sets ?? []} />
        ) : cardio.some((c) => c.id === currentId) ? null : counted.length > 0 && doneCount === counted.length ? (
          <button className="btn btn-main h-16 w-full text-xl" onClick={() => setSheet({ kind: 'finish' })}>Finish workout</button>
        ) : (
          <p className="py-3 text-center text-soft">Tap an exercise to log a set.</p>
        )}
      </section>

      {editing && <EditSet set={editing} we={wes.find((w) => w.id === editing.workoutExerciseId)!} onClose={close} />}
      {noting && <NoteSheet title={noting.name} value={noting.note} onSave={(note) => void act.patchExercise(noting.id, { note })} onClose={close} />}
      {swapping && <SwapSheet we={swapping} inUse={wes.map((w) => w.exerciseId)} onClose={close} />}
      {sheet?.kind === 'finish' && (
        <ConfirmFinish workout={workout} done={doneCount} total={counted.length}
          openCardio={cardio.filter((c) => c.doneAt === null).map((c) => c.label)} onClose={close} />
      )}
    </>
  );
}

function Elapsed({ from }: { from: number }) {
  return <>{duration(useNow(15_000) - from)}</>;
}

function RestBar({ timer }: { timer: RestTimer }) {
  const left = Math.ceil((timer.endsAt - useNow(200)) / 1000);
  const over = left <= 0;
  return (
    <div className="mb-2 flex items-center gap-2">
      <div className="flex-1" role="timer" aria-label="Rest timer">
        <span className={`num text-4xl ${over ? 'text-done' : 'text-plate'}`}>{over ? 'Rest over' : clock(left)}</span>
      </div>
      {!over && <button className="btn num text-xl" aria-label="15 seconds less" onClick={() => void act.adjustTimer(-15)}>−15</button>}
      <button className="btn num text-xl" aria-label="15 seconds more" onClick={() => void act.adjustTimer(15)}>+15</button>
      <button className="btn" onClick={() => void act.stopTimer()}>{over ? 'Hide' : 'Skip'}</button>
    </div>
  );
}

function prefillFor(set: SetRow, we: WorkoutExercise, siblings: SetRow[], last: SetRow[]): Prefill {
  const peers = siblings.filter((s) => s.kind === set.kind);
  const index = peers.findIndex((s) => s.id === set.id);
  if (set.kind === 'work') return prefillWork(index, siblings, last, we.target, we.equipment);
  const firstWork = siblings.find((s) => s.kind === 'work');
  const work = firstWork?.weight ?? prefillWork(0, siblings, last, we.target, we.equipment).weight;
  return prefillWarmup(index, work, we.equipment, we.step);
}

let lastDoneTap = 0;

function SetLogger({ we, set, siblings, last }: { we: WorkoutExercise; set: SetRow; siblings: SetRow[]; last: SetRow[] }) {
  const pre = prefillFor(set, we, siblings, last);
  const weight = set.weight ?? pre.weight;
  const reps = set.reps ?? pre.reps;
  const peers = siblings.filter((s) => s.kind === set.kind);
  const title = `${set.kind === 'warmup' ? 'Warm-up' : 'Set'} ${peers.findIndex((s) => s.id === set.id) + 1} of ${peers.length}`;

  const done = () => {
    const now = Date.now();
    if (weight === null || now - lastDoneTap < DOUBLE_TAP_MS) return;
    lastDoneTap = now;
    void act.completeSet(set.id, weight, reps, now);
  };

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="truncate font-bold">{we.name}</span>
        <span className="shrink-0 text-soft">{title}</span>
      </div>
      <Stepper name="weight" label={weightLabel(we.equipment)} value={weight} step={we.step} max={MAX_KG} decimal
        onNudge={(d) => void act.nudgeSet(set.id, 'weight', weight === null && we.equipment === 'barbell' ? 20 : d, weight)}
        onSet={(n) => void act.patchSet(set.id, { weight: n })} />
      <Stepper name="reps" label={we.target.per ? `reps per ${we.target.per}` : 'reps'} value={reps} step={1} min={1} max={100}
        onNudge={(d) => void act.nudgeSet(set.id, 'reps', d, reps)} onSet={(n) => void act.patchSet(set.id, { reps: n })} />
      {weight === null
        ? <p className="flex h-16 items-center justify-center text-center">Pick a weight that leaves 2 reps in the tank.</p>
        : <button className="btn btn-main mt-1 h-16 w-full text-2xl" onClick={done}>Done</button>}
    </div>
  );
}

function ExerciseCard({ we, sets, last, open, activeSetId, workoutId, onSheet }: {
  we: WorkoutExercise; sets: SetRow[]; last: Last; open: boolean; activeSetId: string | undefined; workoutId: string;
  onSheet: (s: SheetState) => void;
}) {
  const work = sets.filter((s) => s.kind === 'work');
  const done = work.filter((s) => s.doneAt !== null).length;
  const finished = work.length > 0 && done === work.length;
  const { target } = we;
  return (
    <article id={`card-${we.id}`} className={`mb-2 rounded-xl ${open ? 'bg-panel' : ''}`}>
      <button className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2 text-left" aria-expanded={open}
        onClick={() => void act.openCard(workoutId, open ? null : we.id)}>
        <span className="min-w-0">
          <span className={`block text-lg ${open ? 'font-bold' : ''} ${we.skipped ? 'text-soft line-through' : ''}`}>{we.name}</span>
          {we.swappedFrom && <span className="block text-sm text-soft">Instead of {we.swappedFrom}, today only</span>}
          {we.pain && <span className="block text-sm text-pain">Pain flagged</span>}
        </span>
        <span className={`num shrink-0 text-xl ${finished ? 'text-done' : 'text-soft'}`}>{we.skipped ? 'Skipped' : finished ? 'Done' : `${done}/${work.length}`}</span>
      </button>
      {open && (
        <div className="px-3 pb-3">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-soft">Target</dt>
            <dd>{target.sets} × {target.repMin}-{target.repMax}{target.per ? ` per ${target.per}` : ''}, rest {clock(target.restSec)}</dd>
            <dt className="text-soft">Last time</dt>
            <dd>{last
              ? <><SetList sets={last.sets} equipment={we.equipment} /><span className="text-soft">{weightLabel(we.equipment)}, {formatDay(last.date)}</span>{last.pain && <span className="text-pain"> Pain flagged</span>}</>
              : 'No history yet'}</dd>
            <dt className="text-soft">Today</dt>
            <dd>{last ? `Start from ${weightText(last.sets[0]!.weight!, we.equipment)}, same as last time`
              : target.startWeight !== undefined ? `Start at ${weightText(target.startWeight, we.equipment)}`
                : we.equipment === 'bodyweight' ? 'Start with bodyweight' : 'Pick a weight that leaves 2 reps in the tank'}</dd>
          </dl>
          {we.pain && <p className="mt-2 text-pain">Go lighter, swap it or stop. If the pain continues, see a professional.</p>}
          {we.note && <p className="mt-2">{we.note}</p>}
          {sets.length > 0 && !we.skipped && (
            <ol className="mt-2 divide-y divide-line border-y border-line">
              {sets.map((s) => {
                const label = s.kind === 'warmup' ? 'Warm-up' : `Set ${work.indexOf(s) + 1}`;
                return (
                  <li key={s.id}>
                    <button className="flex min-h-12 w-full items-center gap-3 text-left" onClick={() => onSheet({ kind: 'set', id: s.id })}
                      aria-label={`Edit ${label}`}>
                      <span className={`w-20 ${s.id === activeSetId ? 'font-bold text-plate' : 'text-soft'}`}>{label}</span>
                      {s.doneAt !== null ? (
                        <>
                          <span className="num flex-1 text-2xl">{setText(s.weight!, s.reps!, we.equipment)}</span>
                          {s.kind === 'work' && <span className="text-soft">{s.repsLeft === null ? 'Reps left?' : `${s.repsLeft} left`}</span>}
                        </>
                      ) : <span className="text-soft">{s.id === activeSetId ? 'Next' : ''}</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button className="btn !px-1" onClick={() => void act.addSet(we.id, 'warmup')}>Warm-up</button>
            <button className="btn !px-1" onClick={() => void act.addSet(we.id, 'work')}>Extra set</button>
            <button className="btn !px-1" onClick={() => onSheet({ kind: 'note', id: we.id })}>Note</button>
            <button className="btn !px-1" onClick={() => onSheet({ kind: 'swap', id: we.id })}>Swap</button>
            <button className="btn !px-1" onClick={() => void act.setSkipped(we.id, !we.skipped)}>{we.skipped ? 'Unskip' : 'Skip'}</button>
            <button className={`btn !px-1 ${we.pain ? 'text-pain' : ''}`} aria-pressed={we.pain} onClick={() => void act.patchExercise(we.id, { pain: !we.pain })}>
              {we.pain ? 'Clear pain' : 'Pain'}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function CardioCard({ row, open, workoutId }: { row: CardioRow; open: boolean; workoutId: string }) {
  const patch = (field: 'minutes' | 'incline' | 'speed' | 'rounds') => ({
    onNudge: (d: number) => void act.patchCardio(row.id, { [field]: Math.round(((row[field] ?? 0) + d) * 10) / 10 }),
    onSet: (n: number) => void act.patchCardio(row.id, { [field]: n }),
  });
  return (
    <article id={`card-${row.id}`} className={`mb-2 rounded-xl ${open ? 'bg-panel' : ''}`}>
      <button className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2 text-left" aria-expanded={open}
        onClick={() => void act.openCard(workoutId, open ? null : row.id)}>
        <span>
          <span className={`block text-lg ${open ? 'font-bold' : ''}`}>{row.label}</span>
          <span className="block text-sm text-soft">{row.target}</span>
        </span>
        <span className={`num text-xl ${row.doneAt ? 'text-done' : 'text-soft'}`}>{row.doneAt ? 'Done' : 'Cardio'}</span>
      </button>
      {open && (
        <div className="px-3 pb-3">
          {row.kind === 'sprints' && <Stepper name="rounds" label="rounds" value={row.rounds} step={1} max={30} {...patch('rounds')} />}
          <Stepper name="minutes" label="min" value={row.minutes} step={1} max={240} {...patch('minutes')} />
          <Stepper name="incline" label="% incline" value={row.incline} step={1} max={40} decimal {...patch('incline')} />
          <Stepper name="speed" label="km/h" value={row.speed} step={0.5} max={30} decimal {...patch('speed')} />
          {row.doneAt === null
            ? <button className="btn btn-main mt-2 h-14 w-full text-lg" onClick={() => void act.completeCardio(row.id)}>Save cardio</button>
            : <button className="btn mt-2 w-full" onClick={() => void act.patchCardio(row.id, { doneAt: null })}>Mark as not done</button>}
        </div>
      )}
    </article>
  );
}
