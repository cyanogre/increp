import type { SessionSet } from '@/domain/types';
import type { Formatter } from '../format';

const performed = (s: SessionSet) => s.status === 'done' || s.status === 'partial';

/**
 * "6 · 7 · 8 @ 60 kg" for the work sets of one exercise; skipped sets show
 * as "–", a load range as "60–65 kg". Null when nothing was performed.
 */
export function setsSummary(sets: SessionSet[], timeBased: boolean, f: Formatter): string | null {
  const work = sets.filter((s) => s.kind === 'work');
  const done = work.filter(performed);
  if (done.length === 0) return null;
  const reps = work.map((s) => (performed(s) ? (timeBased ? f.clock(s.actual.reps ?? 0) : String(s.actual.reps ?? 0)) : '–')).join(' · ');
  const loads = [...new Set(done.map((s) => s.actual.load).filter((x): x is number => x != null && x > 0))];
  if (loads.length === 0) return reps;
  if (loads.length === 1) return `${reps} @ ${f.weight(loads[0])}`;
  return `${reps} @ ${f.weight(Math.min(...loads))}–${f.weight(Math.max(...loads))}`;
}
