/**
 * The INCREP ladder engine (layer 1: progression *inside* an exercise during a
 * session).
 *
 *   targetReps(i) = startReps + (i − 1) × repIncrement
 *   targetLoad(i) = startLoad + (i − 1) × loadIncrement
 *
 * Climbing the ladder within a session is the method, not evidence of
 * improvement: higher reps on set 5 than on set 1 are planned, not progress.
 */
import type {
  PlannedSet,
  SetConfiguration,
  SetOverride,
  WarmupSet,
  WeekModifier,
} from './types';
import { clamp, roundDecimals, roundToStep } from './units';

export const LIMITS = {
  reps: { min: 1, max: 999 },
  seconds: { min: 1, max: 3600 },
  repIncrement: { min: -50, max: 100 },
  setCount: { min: 1, max: 20 },
  load: { min: 0, max: 1000 },
  loadIncrement: { min: -200, max: 200 },
  rest: { min: 0, max: 1800 },
  rir: { min: 0, max: 10 },
  rpe: { min: 1, max: 10 },
  warmups: { max: 6 },
} as const;

export function defaultSetConfiguration(partial: Partial<SetConfiguration> = {}): SetConfiguration {
  return {
    tracking: 'reps',
    startReps: 5,
    repIncrement: 1,
    setCount: 4,
    startLoad: null,
    loadIncrement: 0,
    restSeconds: 90,
    targetRir: 2,
    targetRpe: null,
    warmups: [],
    overrides: {},
    ...partial,
  };
}

/** Reps (or seconds) for a 1-based set number according to the formula. */
export function formulaReps(config: Pick<SetConfiguration, 'startReps' | 'repIncrement'>, setNumber: number): number {
  return config.startReps + (setNumber - 1) * config.repIncrement;
}

/** Load (kg) for a 1-based set number according to the formula, never negative. */
export function formulaLoad(
  config: Pick<SetConfiguration, 'startLoad' | 'loadIncrement'>,
  setNumber: number,
): number | null {
  if (config.startLoad == null) return null;
  return Math.max(0, roundDecimals(config.startLoad + (setNumber - 1) * config.loadIncrement, 4));
}

function overrideFor(config: SetConfiguration, index: number): SetOverride | undefined {
  const o = config.overrides?.[String(index)];
  if (!o) return undefined;
  const keys = Object.keys(o).filter((k) => (o as Record<string, unknown>)[k] !== undefined);
  return keys.length > 0 ? o : undefined;
}

/** Generate the work sets of a ladder. */
export function generateWorkSets(config: SetConfiguration): PlannedSet[] {
  const count = clamp(Math.round(config.setCount), LIMITS.setCount.min, LIMITS.setCount.max);
  const sets: PlannedSet[] = [];
  for (let i = 0; i < count; i++) {
    const o = overrideFor(config, i);
    const reps = Math.max(1, Math.round(o?.reps ?? formulaReps(config, i + 1)));
    const load = o && 'load' in o && o.load !== undefined ? (o.load == null ? null : Math.max(0, o.load)) : formulaLoad(config, i + 1);
    sets.push({
      kind: 'work',
      index: i,
      reps,
      load,
      restSeconds: Math.max(0, Math.round(o?.restSeconds ?? config.restSeconds)),
      rir: o && 'rir' in o && o.rir !== undefined ? o.rir : config.targetRir,
      overridden: !!o,
    });
  }
  return sets;
}

/** Warm-up sets derived from the first work-set load. */
export function generateWarmupSets(config: SetConfiguration, loadStep = 2.5): PlannedSet[] {
  const work = generateWorkSets(config);
  const firstLoad = work[0]?.load ?? null;
  return (config.warmups ?? []).slice(0, LIMITS.warmups.max).map((w: WarmupSet, index) => ({
    kind: 'warmup' as const,
    index,
    reps: Math.max(1, Math.round(w.reps)),
    load:
      firstLoad == null || firstLoad <= 0
        ? null
        : Math.max(0, roundToStep((firstLoad * clamp(w.loadPercent, 0, 100)) / 100, loadStep)),
    restSeconds: 60,
    rir: null,
    overridden: false,
  }));
}

/** Full ladder: warm-ups first, then work sets. */
export function generateLadder(config: SetConfiguration, loadStep = 2.5): PlannedSet[] {
  return [...generateWarmupSets(config, loadStep), ...generateWorkSets(config)];
}

/** Set or clear the override of one work set. Returns a new configuration. */
export function setOverride(
  config: SetConfiguration,
  index: number,
  override: SetOverride | null,
): SetConfiguration {
  const overrides = { ...(config.overrides ?? {}) };
  if (override == null || Object.keys(override).length === 0) delete overrides[String(index)];
  else overrides[String(index)] = { ...override };
  return { ...config, overrides };
}

/**
 * Changing the number of sets drops overrides that no longer exist so they do
 * not resurface if the ladder grows again.
 */
export function withSetCount(config: SetConfiguration, setCount: number): SetConfiguration {
  const n = clamp(Math.round(setCount), LIMITS.setCount.min, LIMITS.setCount.max);
  const overrides: Record<string, SetOverride> = {};
  for (const [k, v] of Object.entries(config.overrides ?? {})) {
    if (Number(k) < n) overrides[k] = v;
  }
  return { ...config, setCount: n, overrides };
}

export interface LadderSummary {
  setCount: number;
  totalReps: number;
  /** kg·reps; null if no set has a defined load. */
  volume: number | null;
  minReps: number;
  maxReps: number;
  totalRestSeconds: number;
}

export function summarizeLadder(sets: PlannedSet[]): LadderSummary {
  const work = sets.filter((s) => s.kind === 'work');
  let volume: number | null = null;
  for (const s of work) {
    if (s.load != null && s.load > 0) volume = (volume ?? 0) + s.load * s.reps;
  }
  return {
    setCount: work.length,
    totalReps: work.reduce((a, s) => a + s.reps, 0),
    volume: volume == null ? null : roundDecimals(volume, 2),
    minReps: work.length ? Math.min(...work.map((s) => s.reps)) : 0,
    maxReps: work.length ? Math.max(...work.map((s) => s.reps)) : 0,
    // Rest after the last set belongs to the transition, not to the exercise.
    totalRestSeconds: work.slice(0, -1).reduce((a, s) => a + s.restSeconds, 0),
  };
}

export const DEFAULT_TEMPO_SECONDS_PER_REP = 3.5;
export const SET_SETUP_SECONDS = 20;
export const EXERCISE_TRANSITION_SECONDS = 60;

/**
 * Estimated duration (seconds) of one exercise. This is an *estimate*: it
 * assumes ~3.5 s per repetition, a short setup per set and the planned rests.
 */
export function estimateExerciseSeconds(config: SetConfiguration, loadStep = 2.5, unilateral = false): number {
  const sets = generateLadder(config, loadStep);
  let total = 0;
  sets.forEach((s, i) => {
    const work = config.tracking === 'time' ? s.reps : s.reps * DEFAULT_TEMPO_SECONDS_PER_REP;
    // Unilateral exercises are performed once per side.
    const sides = unilateral ? 2 : 1;
    total += work * sides + SET_SETUP_SECONDS;
    if (i < sets.length - 1) total += s.restSeconds;
  });
  return Math.round(total);
}

/** Apply a program week modifier to a configuration (program-level layer). */
export function applyWeekModifier(
  config: SetConfiguration,
  mod: WeekModifier | null | undefined,
  loadStep = 2.5,
): SetConfiguration {
  if (!mod) return config;
  const setCount = clamp(config.setCount + mod.setsDelta, LIMITS.setCount.min, LIMITS.setCount.max);
  const next: SetConfiguration = {
    ...withSetCount(config, setCount),
    startReps: Math.max(1, config.startReps + mod.repsDelta),
    targetRir: config.targetRir == null ? null : clamp(config.targetRir + mod.rirDelta, 0, 10),
  };
  if (config.startLoad != null && mod.loadPercent !== 100) {
    next.startLoad = Math.max(0, roundToStep((config.startLoad * mod.loadPercent) / 100, loadStep));
  }
  return next;
}

export type ConfigIssueCode =
  | 'start_reps_range'
  | 'increment_range'
  | 'set_count_range'
  | 'load_range'
  | 'load_increment_range'
  | 'rest_range'
  | 'rir_range'
  | 'rpe_range'
  | 'non_positive_reps'
  | 'negative_load'
  | 'warmup_invalid'
  | 'not_a_number';

export interface ConfigIssue {
  field: keyof SetConfiguration | `overrides.${number}`;
  code: ConfigIssueCode;
  /** Blocking errors prevent saving; warnings are informative. */
  severity: 'error' | 'warning';
}

function bad(v: unknown): boolean {
  return typeof v !== 'number' || !Number.isFinite(v);
}

/** Validate a configuration. An empty array means it can be saved. */
export function validateSetConfiguration(config: SetConfiguration): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  const rmin = config.tracking === 'time' ? LIMITS.seconds.min : LIMITS.reps.min;
  const rmax = config.tracking === 'time' ? LIMITS.seconds.max : LIMITS.reps.max;
  const num = (field: keyof SetConfiguration, v: unknown) => {
    if (bad(v)) {
      issues.push({ field, code: 'not_a_number', severity: 'error' });
      return false;
    }
    return true;
  };
  if (num('startReps', config.startReps) && (config.startReps < rmin || config.startReps > rmax || !Number.isInteger(config.startReps)))
    issues.push({ field: 'startReps', code: 'start_reps_range', severity: 'error' });
  if (num('repIncrement', config.repIncrement) && (config.repIncrement < LIMITS.repIncrement.min || config.repIncrement > LIMITS.repIncrement.max || !Number.isInteger(config.repIncrement)))
    issues.push({ field: 'repIncrement', code: 'increment_range', severity: 'error' });
  if (num('setCount', config.setCount) && (config.setCount < LIMITS.setCount.min || config.setCount > LIMITS.setCount.max || !Number.isInteger(config.setCount)))
    issues.push({ field: 'setCount', code: 'set_count_range', severity: 'error' });
  if (config.startLoad != null && num('startLoad', config.startLoad) && (config.startLoad < LIMITS.load.min || config.startLoad > LIMITS.load.max))
    issues.push({ field: 'startLoad', code: 'load_range', severity: 'error' });
  if (num('loadIncrement', config.loadIncrement) && (config.loadIncrement < LIMITS.loadIncrement.min || config.loadIncrement > LIMITS.loadIncrement.max))
    issues.push({ field: 'loadIncrement', code: 'load_increment_range', severity: 'error' });
  if (num('restSeconds', config.restSeconds) && (config.restSeconds < LIMITS.rest.min || config.restSeconds > LIMITS.rest.max))
    issues.push({ field: 'restSeconds', code: 'rest_range', severity: 'error' });
  if (config.targetRir != null && (bad(config.targetRir) || config.targetRir < 0 || config.targetRir > 10))
    issues.push({ field: 'targetRir', code: 'rir_range', severity: 'error' });
  if (config.targetRpe != null && (bad(config.targetRpe) || config.targetRpe < 1 || config.targetRpe > 10))
    issues.push({ field: 'targetRpe', code: 'rpe_range', severity: 'error' });
  if ((config.warmups ?? []).length > LIMITS.warmups.max || (config.warmups ?? []).some((w) => bad(w.reps) || w.reps < 1 || bad(w.loadPercent) || w.loadPercent < 0 || w.loadPercent > 100))
    issues.push({ field: 'warmups', code: 'warmup_invalid', severity: 'error' });

  if (issues.some((i) => i.severity === 'error')) return issues;

  // Formula-derived problems (only meaningful once the inputs are valid).
  for (let i = 1; i <= config.setCount; i++) {
    const o = config.overrides?.[String(i - 1)];
    const reps = o?.reps ?? formulaReps(config, i);
    if (reps < 1) {
      issues.push({ field: `overrides.${i - 1}`, code: 'non_positive_reps', severity: 'error' });
      break;
    }
  }
  if (config.startLoad != null) {
    for (let i = 1; i <= config.setCount; i++) {
      const raw = config.startLoad + (i - 1) * config.loadIncrement;
      if (raw < 0 && config.overrides?.[String(i - 1)]?.load === undefined) {
        issues.push({ field: 'loadIncrement', code: 'negative_load', severity: 'warning' });
        break;
      }
    }
  }
  for (const [k, o] of Object.entries(config.overrides ?? {})) {
    if (o.reps !== undefined && (bad(o.reps) || o.reps < 1 || o.reps > rmax))
      issues.push({ field: `overrides.${Number(k)}`, code: 'start_reps_range', severity: 'error' });
    if (o.load != null && (bad(o.load) || o.load < 0 || o.load > LIMITS.load.max))
      issues.push({ field: `overrides.${Number(k)}`, code: 'load_range', severity: 'error' });
    if (o.restSeconds !== undefined && (bad(o.restSeconds) || o.restSeconds < 0 || o.restSeconds > LIMITS.rest.max))
      issues.push({ field: `overrides.${Number(k)}`, code: 'rest_range', severity: 'error' });
  }
  return issues;
}

export function hasBlockingIssues(issues: ConfigIssue[]): boolean {
  return issues.some((i) => i.severity === 'error');
}

/**
 * Coerce arbitrary (imported / user typed) input into a valid configuration.
 * Used by the importer so a malformed file can never store negative reps.
 */
export function sanitizeSetConfiguration(input: Partial<SetConfiguration> | null | undefined): SetConfiguration {
  const d = defaultSetConfiguration();
  const c = { ...d, ...(input ?? {}) } as SetConfiguration;
  const int = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), min, max) : fallback;
  const real = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(roundDecimals(v, 4), min, max) : fallback;
  const tracking = c.tracking === 'time' ? 'time' : 'reps';
  const rmax = tracking === 'time' ? LIMITS.seconds.max : LIMITS.reps.max;
  const overrides: Record<string, SetOverride> = {};
  const setCount = int(c.setCount, d.setCount, LIMITS.setCount.min, LIMITS.setCount.max);
  for (const [k, o] of Object.entries(c.overrides ?? {})) {
    const idx = Number(k);
    if (!Number.isInteger(idx) || idx < 0 || idx >= setCount || !o || typeof o !== 'object') continue;
    const so: SetOverride = {};
    if (typeof o.reps === 'number' && Number.isFinite(o.reps)) so.reps = clamp(Math.round(o.reps), 1, rmax);
    if (o.load === null) so.load = null;
    else if (typeof o.load === 'number' && Number.isFinite(o.load)) so.load = clamp(roundDecimals(o.load, 4), 0, LIMITS.load.max);
    if (typeof o.restSeconds === 'number' && Number.isFinite(o.restSeconds)) so.restSeconds = clamp(Math.round(o.restSeconds), 0, LIMITS.rest.max);
    if (o.rir === null) so.rir = null;
    else if (typeof o.rir === 'number' && Number.isFinite(o.rir)) so.rir = clamp(Math.round(o.rir), 0, 10);
    if (Object.keys(so).length) overrides[String(idx)] = so;
  }
  let startReps = int(c.startReps, d.startReps, 1, rmax);
  let repIncrement = int(c.repIncrement, d.repIncrement, LIMITS.repIncrement.min, LIMITS.repIncrement.max);
  // Never allow a descending ladder to reach zero or negative reps.
  if (startReps + (setCount - 1) * repIncrement < 1) {
    repIncrement = Math.max(repIncrement, Math.ceil((1 - startReps) / Math.max(1, setCount - 1)));
  }
  return {
    tracking,
    startReps,
    repIncrement,
    setCount,
    startLoad: c.startLoad == null ? null : real(c.startLoad, 0, 0, LIMITS.load.max),
    loadIncrement: real(c.loadIncrement, 0, LIMITS.loadIncrement.min, LIMITS.loadIncrement.max),
    restSeconds: int(c.restSeconds, d.restSeconds, 0, LIMITS.rest.max),
    targetRir: c.targetRir == null ? null : int(c.targetRir, 2, 0, 10),
    targetRpe: c.targetRpe == null ? null : int(c.targetRpe, 8, 1, 10),
    warmups: Array.isArray(c.warmups)
      ? c.warmups
          .filter((w) => w && typeof w.reps === 'number' && Number.isFinite(w.reps))
          .slice(0, LIMITS.warmups.max)
          .map((w) => ({ reps: clamp(Math.round(w.reps), 1, 100), loadPercent: real(w.loadPercent, 50, 0, 100) }))
      : [],
    overrides,
  };
}
