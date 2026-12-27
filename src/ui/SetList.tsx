import type { Equipment, SetRow } from '../db/types';
import { setText } from '../lib/format';

/** Finished sets in one line; each set stays whole when the line wraps. */
export function SetList({ sets, equipment }: { sets: SetRow[]; equipment: Equipment }) {
  return (
    <span className="num text-xl">
      {sets.map((s, i) => (
        <span key={s.id}><span className="whitespace-nowrap">{setText(s.weight!, s.reps!, equipment)}{i < sets.length - 1 && ','}</span>{' '}</span>
      ))}
    </span>
  );
}
