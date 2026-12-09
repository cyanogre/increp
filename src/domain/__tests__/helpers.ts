import { defaultSetConfiguration } from '../ladder';
import type { SessionSet, SetConfiguration } from '../types';
import { createSession, type PlanItem, type WorkoutContext } from '../workout';

export function counterIds(prefix = 'id') {
  let n = 0;
  return () => `${prefix}${++n}`;
}

export function ctx(now = 1_000_000, newId = counterIds()): WorkoutContext {
  return { now, newId, loadStep: 2.5 };
}

export function item(exerciseId: string, config: Partial<SetConfiguration> = {}, extra: Partial<PlanItem> = {}): PlanItem {
  return {
    exerciseId,
    exerciseName: exerciseId,
    programExerciseId: null,
    config: defaultSetConfiguration(config),
    ...extra,
  };
}

export function session(items: PlanItem[], c: WorkoutContext = ctx()) {
  return createSession({ name: 'Test', items }, c);
}

/** Build work sets quickly for progression tests. */
export function sets(rows: { planned: number; actual: number | null; load?: number | null; plannedLoad?: number | null; rir?: number | null; targetRir?: number | null; status?: SessionSet['status']; pain?: boolean }[]): SessionSet[] {
  return rows.map((r, i) => ({
    id: `s${i}`,
    kind: 'work',
    planned: { reps: r.planned, load: r.plannedLoad ?? r.load ?? null, rir: r.targetRir ?? 2, restSeconds: 90 },
    actual: { reps: r.actual, load: r.load ?? null, rir: r.rir ?? null },
    status: r.status ?? (r.actual == null ? 'skipped' : r.actual >= r.planned ? 'done' : 'partial'),
    modified: false,
    added: false,
    pain: r.pain ?? false,
    completedAt: 1,
  }));
}
