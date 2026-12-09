/**
 * Deterministic progression engine (layer 2: performance *between* sessions).
 *
 * Principles (see CLAUDE.md):
 *  - Transparent: every recommendation carries a reason key + parameters.
 *  - One change at a time: never more than one parameter family.
 *  - Missing reps are not failure: 85 %+ completion keeps the plan.
 *  - Skipped sets are not counted as failed sets.
 *  - Pain is never interpreted as lack of effort: no progression is proposed
 *    while pain is reported, and nothing blames the user.
 *  - The engine only *recommends*. Nothing is applied without the user.
 */
import type { Recommendation, SessionSet, SetConfiguration } from './types';
import { floorToStep, roundDecimals, roundToStep } from './units';

export interface HistoryEntry {
  sessionId: string;
  date: number;
  config: SetConfiguration;
  sets: SessionSet[];
  sessionRpe: number | null;
}

export interface EngineOptions {
  /** Smallest load jump available to the user (kg). */
  loadStep: number;
  /** Highest reps the last set of a bodyweight ladder should reach before
   *  asking for something else than more reps. */
  maxLastSetReps: number;
  /** Seconds added per progression for time-based exercises. */
  timeStep: number;
}

export const DEFAULT_ENGINE_OPTIONS: EngineOptions = { loadStep: 2.5, maxLastSetReps: 25, timeStep: 5 };

export interface SessionMetrics {
  plannedWorkSets: number;
  attemptedSets: number;
  skippedSets: number;
  /** Σ min(actual, planned) / Σ planned over attempted sets. */
  completion: number;
  firstHalfCompletion: number;
  lastSetsCompletion: number;
  /** Mean (actual RIR − target RIR) where both exist; null otherwise. */
  rirDelta: number | null;
  /** Reps above plan on the last attempted set. */
  lastSetSurplus: number;
  pain: boolean;
  /** Heaviest load used on work sets (kg), null if unloaded. */
  topLoad: number | null;
  /** Actual load reached the planned load on every attempted loaded set. */
  loadOnPlan: boolean;
}

function ratio(sets: SessionSet[]): number {
  let planned = 0;
  let got = 0;
  for (const s of sets) {
    planned += s.planned.reps;
    got += Math.min(s.actual.reps ?? 0, s.planned.reps);
  }
  return planned > 0 ? got / planned : 0;
}

export function computeMetrics(entry: HistoryEntry): SessionMetrics {
  const work = entry.sets.filter((s) => s.kind === 'work');
  const attempted = work.filter((s) => s.status === 'done' || s.status === 'partial');
  const half = Math.ceil(attempted.length / 2);
  const rirPairs = attempted.filter((s) => s.actual.rir != null && s.planned.rir != null);
  const last = attempted[attempted.length - 1];
  let topLoad: number | null = null;
  let loadOnPlan = true;
  for (const s of attempted) {
    if (s.actual.load != null && s.actual.load > 0) topLoad = Math.max(topLoad ?? 0, s.actual.load);
    if (s.planned.load != null && s.planned.load > 0 && (s.actual.load ?? 0) + 1e-6 < s.planned.load) loadOnPlan = false;
  }
  return {
    plannedWorkSets: work.length,
    attemptedSets: attempted.length,
    skippedSets: work.filter((s) => s.status === 'skipped').length,
    completion: ratio(attempted),
    firstHalfCompletion: ratio(attempted.slice(0, half)),
    lastSetsCompletion: ratio(attempted.slice(-2)),
    rirDelta: rirPairs.length
      ? rirPairs.reduce((a, s) => a + ((s.actual.rir as number) - (s.planned.rir as number)), 0) / rirPairs.length
      : null,
    lastSetSurplus: last ? Math.max(0, (last.actual.reps ?? 0) - last.planned.reps) : 0,
    pain: work.some((s) => s.pain),
    topLoad,
    loadOnPlan,
  };
}

const pct = (x: number) => Math.round(x * 100);

function maintain(key: string, params: Record<string, string | number> = {}, confidence: Recommendation['confidence'] = 'medium'): Recommendation {
  return { kind: 'maintain', changes: {}, reason: { key, params }, confidence, temporary: false };
}

/**
 * Recommend the next configuration for one exercise.
 * @param current configuration currently stored in the program / defaults
 * @param history most recent first; entries of the same exercise
 */
export function recommend(
  current: SetConfiguration,
  history: HistoryEntry[],
  opts: EngineOptions = DEFAULT_ENGINE_OPTIONS,
): Recommendation {
  if (history.length === 0) return maintain('no_history', {}, 'low');
  const S = computeMetrics(history[0]);
  const P = history[1] ? computeMetrics(history[1]) : null;

  // 1. Pain or discomfort: never push, never blame.
  if (S.pain) return maintain('pain_reported', {}, 'high');

  // 2. Not enough attempted work to judge (skipped sets are not failures).
  if (S.attemptedSets === 0 || S.attemptedSets < Math.ceil(S.plannedWorkSets / 2)) {
    return maintain('incomplete_data', { attempted: S.attemptedSets, planned: S.plannedWorkSets }, 'low');
  }

  const loaded = current.startLoad != null || S.topLoad != null;
  const success = (m: SessionMetrics) => m.completion >= 0.999 && m.loadOnPlan;
  const easy = (m: SessionMetrics) => success(m) && ((m.rirDelta != null && m.rirDelta >= 2) || m.lastSetSurplus >= 2);
  const lastSetReps = current.startReps + (current.setCount - 1) * current.repIncrement;

  // 3. Progress — only one parameter family changes.
  if (easy(S) || (success(S) && P != null && success(P))) {
    const reasonKey = easy(S) ? 'too_easy' : 'two_successful';
    if (loaded) {
      const base = current.startLoad ?? S.topLoad ?? 0;
      const next = roundToStep(base + opts.loadStep, opts.loadStep);
      return {
        kind: 'increase_load',
        changes: { startLoad: next },
        reason: { key: reasonKey, params: { from: roundDecimals(base, 2), to: next } },
        confidence: easy(S) ? 'medium' : 'high',
        temporary: false,
      };
    }
    if (current.tracking === 'time') {
      const to = current.startReps + opts.timeStep;
      return {
        kind: 'increase_start_reps',
        changes: { startReps: to },
        reason: { key: `${reasonKey}_time`, params: { from: current.startReps, to } },
        confidence: 'medium',
        temporary: false,
      };
    }
    if (lastSetReps + 1 <= opts.maxLastSetReps) {
      const to = current.startReps + 1;
      return {
        kind: 'increase_start_reps',
        changes: { startReps: to },
        reason: { key: `${reasonKey}_reps`, params: { from: current.startReps, to } },
        confidence: 'medium',
        temporary: false,
      };
    }
    if (current.setCount < 6) {
      return {
        kind: 'change_sets',
        changes: { setCount: current.setCount + 1 },
        reason: { key: 'rep_ceiling_add_set', params: { max: opts.maxLastSetReps, to: current.setCount + 1 } },
        confidence: 'low',
        temporary: false,
      };
    }
    return maintain('rep_ceiling_variation', { max: opts.maxLastSetReps }, 'low');
  }

  // 4. First success: confirm before progressing.
  if (success(S)) return maintain('consolidate', { completion: pct(S.completion) }, 'medium');

  // 5. Fatigue concentrated in the last sets: adjust rest or slope.
  if (S.firstHalfCompletion >= 0.95 && S.lastSetsCompletion < 0.8) {
    if (current.restSeconds < 180) {
      const to = Math.min(300, current.restSeconds + 30);
      return {
        kind: 'increase_rest',
        changes: { restSeconds: to },
        reason: { key: 'late_fatigue_rest', params: { from: current.restSeconds, to, last: pct(S.lastSetsCompletion) } },
        confidence: 'medium',
        temporary: false,
      };
    }
    if (current.repIncrement > 1) {
      const to = current.repIncrement - 1;
      return {
        kind: 'change_increment',
        changes: { repIncrement: to },
        reason: { key: 'late_fatigue_increment', params: { from: current.repIncrement, to } },
        confidence: 'medium',
        temporary: false,
      };
    }
  }

  // 6. Close to target: keep going, it is not a failed session.
  if (S.completion >= 0.85) return maintain('close_to_target', { completion: pct(S.completion) }, 'medium');

  // 7. Two sessions clearly below target: make it achievable again.
  if (S.completion < 0.7 && P != null && P.completion < 0.85 && !P.pain) {
    if (loaded && (current.startLoad ?? S.topLoad ?? 0) > 0) {
      const base = current.startLoad ?? S.topLoad ?? 0;
      const to = Math.max(0, floorToStep(base * 0.9, opts.loadStep));
      return {
        kind: 'decrease_load',
        changes: { startLoad: to },
        reason: { key: 'two_below_load', params: { from: roundDecimals(base, 2), to, completion: pct(S.completion) } },
        confidence: 'medium',
        temporary: false,
      };
    }
    if (current.startReps > 1) {
      const to = current.startReps - 1;
      return {
        kind: 'decrease_start_reps',
        changes: { startReps: to },
        reason: { key: 'two_below_reps', params: { from: current.startReps, to, completion: pct(S.completion) } },
        confidence: 'medium',
        temporary: false,
      };
    }
  }

  // 8. Accumulated fatigue across sessions: suggest a temporary lighter week.
  const recent = history.slice(0, 3).map(computeMetrics);
  const rpes = history.slice(0, 3).map((h) => h.sessionRpe).filter((x): x is number => x != null);
  if (
    recent.length === 3 &&
    recent[0].completion < recent[1].completion &&
    recent[1].completion < recent[2].completion &&
    rpes.length >= 2 &&
    rpes.reduce((a, b) => a + b, 0) / rpes.length >= 9 &&
    current.setCount > 2
  ) {
    return {
      kind: 'deload',
      changes: { setCount: current.setCount - 1 },
      reason: { key: 'accumulated_fatigue', params: { to: current.setCount - 1 } },
      confidence: 'low',
      temporary: true,
    };
  }

  return maintain('single_off_day', { completion: pct(S.completion) }, 'medium');
}

/** Apply an accepted recommendation (optionally modified by the user). */
export function applyRecommendation(config: SetConfiguration, changes: Partial<SetConfiguration>): SetConfiguration {
  const next: SetConfiguration = { ...config, ...changes };
  if (changes.setCount != null) {
    const overrides: SetConfiguration['overrides'] = {};
    for (const [k, v] of Object.entries(config.overrides)) if (Number(k) < changes.setCount) overrides[k] = v;
    next.overrides = overrides;
  }
  return next;
}
