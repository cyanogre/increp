/**
 * Personal records. Records compare the user only with their own history.
 * e1RM values are estimates (Epley, ≤12 reps) and are flagged as such.
 */
import type { PersonalRecord, RecordType, SessionExercise, TrackingMode } from './types';
import { estimateOneRepMax, roundDecimals } from './units';

export type RecordCandidate = Omit<PersonalRecord, 'id'>;

const EPS = 1e-6;

export function sessionExerciseRecords(
  e: Pick<SessionExercise, 'exerciseId' | 'sets'> & { config: { tracking: TrackingMode } },
  sessionId: string,
  achievedAt: number,
): RecordCandidate[] {
  const best = new Map<RecordType, RecordCandidate>();
  const consider = (c: RecordCandidate) => {
    const prev = best.get(c.type);
    if (!prev || c.value > prev.value + EPS) best.set(c.type, c);
  };
  let sessionVolume = 0;
  const base = { exerciseId: e.exerciseId, sessionId, achievedAt };
  for (const s of e.sets) {
    if (s.kind !== 'work') continue;
    if (s.status !== 'done' && s.status !== 'partial') continue;
    const reps = s.actual.reps ?? 0;
    if (reps <= 0) continue;
    const load = s.actual.load ?? 0;
    if (e.config.tracking === 'time') {
      consider({ ...base, type: 'max_duration', value: reps, reps, load: load || null, setId: s.id, estimated: false });
      continue;
    }
    if (load > 0) {
      consider({ ...base, type: 'max_load', value: roundDecimals(load, 4), reps, load, setId: s.id, estimated: false });
      const e1 = estimateOneRepMax(load, reps);
      if (e1 != null) consider({ ...base, type: 'e1rm', value: e1, reps, load, setId: s.id, estimated: true });
      consider({ ...base, type: 'best_set_volume', value: roundDecimals(load * reps, 2), reps, load, setId: s.id, estimated: false });
      sessionVolume += load * reps;
    } else {
      consider({ ...base, type: 'max_reps', value: reps, reps, load: null, setId: s.id, estimated: false });
    }
  }
  if (sessionVolume > 0) {
    best.set('session_volume', {
      ...base,
      type: 'session_volume',
      value: roundDecimals(sessionVolume, 2),
      reps: null,
      load: null,
      setId: null,
      estimated: false,
    });
  }
  return [...best.values()];
}

export interface RecordEvaluation {
  candidate: RecordCandidate;
  previous: number | null;
  /** True only when an existing record was beaten (first values are baselines). */
  improved: boolean;
}

/** Compare candidates with the current bests of the same exercise. */
export function evaluateRecords(
  candidates: RecordCandidate[],
  currentBest: Partial<Record<RecordType, number>>,
): RecordEvaluation[] {
  const out: RecordEvaluation[] = [];
  for (const c of candidates) {
    const prev = currentBest[c.type];
    if (prev == null) out.push({ candidate: c, previous: null, improved: false });
    else if (c.value > prev + EPS) out.push({ candidate: c, previous: prev, improved: true });
  }
  return out;
}

/** Record types worth celebrating (session volume is informative only). */
export const CELEBRATED_RECORDS: RecordType[] = ['max_load', 'e1rm', 'max_reps', 'max_duration', 'best_set_volume'];
