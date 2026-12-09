/**
 * Statistics over completed sessions. Every function here works on recorded
 * data only. Values that are estimates (e1RM, muscle-set distribution) are
 * documented as such and labelled in the UI. No calories, recovery or muscle
 * growth metrics are produced: there is not enough information to compute
 * them reasonably.
 */
import { addGroupSets, addMuscleSets, normalizeGroupTotals, type MetaLookup } from './analysis';
import type { MuscleGroup } from './taxonomy';
import type { SessionExercise, WorkoutSession } from './types';
import { estimateOneRepMax, roundDecimals } from './units';
import { activeElapsedMs } from './workout';

export const DAY_MS = 24 * 60 * 60 * 1000;

export function dayKey(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Start of the week containing `ts`; weekStartsOn: 0 = Sunday, 1 = Monday. */
export function startOfWeek(ts: number, weekStartsOn: 0 | 1 = 1): number {
  const d = new Date(startOfDay(ts));
  const diff = (d.getDay() - weekStartsOn + 7) % 7;
  d.setDate(d.getDate() - diff);
  return d.getTime();
}

export function addDays(ts: number, days: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

export type PeriodKey = 'week' | 'month' | 'quarter' | 'year' | 'custom';

export function periodRange(key: Exclude<PeriodKey, 'custom'>, now: number): { from: number; to: number } {
  const to = now;
  const days = key === 'week' ? 7 : key === 'month' ? 30 : key === 'quarter' ? 91 : 365;
  return { from: startOfDay(addDays(now, -(days - 1))), to };
}

export function inRange(sessions: WorkoutSession[], from: number, to: number): WorkoutSession[] {
  return sessions.filter((s) => s.status === 'completed' && s.startedAt >= from && s.startedAt <= to);
}

const isPerformed = (s: { status: string }) => s.status === 'done' || s.status === 'partial';

export function performedWorkSets(e: SessionExercise) {
  return e.sets.filter((s) => s.kind === 'work' && isPerformed(s));
}

export interface SessionTotals {
  sets: number;
  reps: number;
  volume: number;
  durationMs: number;
  plannedSets: number;
  completionRatio: number;
  avgRir: number | null;
}

export function sessionTotals(s: WorkoutSession): SessionTotals {
  let sets = 0,
    reps = 0,
    volume = 0,
    planned = 0,
    rirSum = 0,
    rirN = 0;
  for (const e of s.exercises)
    for (const st of e.sets) {
      if (st.kind !== 'work') continue;
      planned++;
      if (!isPerformed(st)) continue;
      sets++;
      reps += st.actual.reps ?? 0;
      if (st.actual.load && st.actual.reps) volume += st.actual.load * st.actual.reps;
      if (st.actual.rir != null) {
        rirSum += st.actual.rir;
        rirN++;
      }
    }
  return {
    sets,
    reps,
    volume: roundDecimals(volume, 2),
    durationMs: activeElapsedMs(s, s.endedAt ?? s.updatedAt),
    plannedSets: planned,
    completionRatio: planned ? sets / planned : 0,
    avgRir: rirN ? roundDecimals(rirSum / rirN, 1) : null,
  };
}

/** Weighted sets per muscle in the given sessions (primary 1, secondary 0.5). */
export function muscleWorkload(sessions: WorkoutSession[], lookup: MetaLookup): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) for (const e of s.exercises) addMuscleSets(out, lookup(e.exerciseId), performedWorkSets(e).length);
  for (const k of Object.keys(out)) out[k] = roundDecimals(out[k], 1);
  return out;
}

export function groupWorkload(sessions: WorkoutSession[], lookup: MetaLookup): Record<MuscleGroup, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) for (const e of s.exercises) addGroupSets(out, lookup(e.exerciseId), performedWorkSets(e).length);
  return normalizeGroupTotals(out);
}

/** Average number of sessions per week in which each group got ≥1 set. */
export function groupFrequency(
  sessions: WorkoutSession[],
  lookup: MetaLookup,
  from: number,
  to: number,
): Record<string, number> {
  const weeks = Math.max(1, (to - from) / (7 * DAY_MS));
  const counts: Record<string, number> = {};
  for (const s of sessions) {
    const groups = new Set<string>();
    for (const e of s.exercises) {
      if (performedWorkSets(e).length === 0) continue;
      const meta = lookup(e.exerciseId);
      const load: Record<string, number> = {};
      addGroupSets(load, meta, 1);
      for (const [g, v] of Object.entries(load)) if (v >= 1) groups.add(g);
    }
    groups.forEach((g) => (counts[g] = (counts[g] ?? 0) + 1));
  }
  for (const k of Object.keys(counts)) counts[k] = roundDecimals(counts[k] / weeks, 1);
  return counts;
}

export interface WeeklyPoint {
  weekStart: number;
  sessions: number;
  sets: number;
  reps: number;
  volume: number;
  durationMs: number;
}

export function weeklySeries(sessions: WorkoutSession[], from: number, to: number, weekStartsOn: 0 | 1 = 1): WeeklyPoint[] {
  const points: WeeklyPoint[] = [];
  const idx = new Map<number, WeeklyPoint>();
  for (let w = startOfWeek(from, weekStartsOn); w <= to; w = addDays(w, 7)) {
    const p = { weekStart: w, sessions: 0, sets: 0, reps: 0, volume: 0, durationMs: 0 };
    points.push(p);
    idx.set(w, p);
  }
  for (const s of sessions) {
    if (s.status !== 'completed') continue;
    const p = idx.get(startOfWeek(s.startedAt, weekStartsOn));
    if (!p) continue;
    const t = sessionTotals(s);
    p.sessions++;
    p.sets += t.sets;
    p.reps += t.reps;
    p.volume = roundDecimals(p.volume + t.volume, 2);
    p.durationMs += t.durationMs;
  }
  return points;
}

export interface ExercisePoint {
  sessionId: string;
  date: number;
  topLoad: number | null;
  /** Estimated (Epley); null when no set ≤ 12 reps with load. */
  e1rm: number | null;
  bestReps: number;
  totalReps: number;
  volume: number;
  sets: number;
  avgRir: number | null;
  completion: number;
}

export function exerciseSeries(sessions: WorkoutSession[], exerciseId: string): ExercisePoint[] {
  const out: ExercisePoint[] = [];
  for (const s of [...sessions].sort((a, b) => a.startedAt - b.startedAt)) {
    if (s.status !== 'completed') continue;
    const sets = s.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter((x) => x.kind === 'work'));
    const done = sets.filter(isPerformed);
    if (done.length === 0) continue;
    let topLoad: number | null = null;
    let e1rm: number | null = null;
    let bestReps = 0;
    let totalReps = 0;
    let volume = 0;
    let rirSum = 0;
    let rirN = 0;
    let planned = 0;
    let got = 0;
    for (const st of sets) {
      planned += st.planned.reps;
      if (!isPerformed(st)) continue;
      const r = st.actual.reps ?? 0;
      got += Math.min(r, st.planned.reps);
      totalReps += r;
      bestReps = Math.max(bestReps, r);
      const l = st.actual.load ?? 0;
      if (l > 0) {
        topLoad = Math.max(topLoad ?? 0, l);
        volume += l * r;
        const est = estimateOneRepMax(l, r);
        if (est != null) e1rm = Math.max(e1rm ?? 0, est);
      }
      if (st.actual.rir != null) {
        rirSum += st.actual.rir;
        rirN++;
      }
    }
    out.push({
      sessionId: s.id,
      date: s.startedAt,
      topLoad,
      e1rm,
      bestReps,
      totalReps,
      volume: roundDecimals(volume, 2),
      sets: done.length,
      avgRir: rirN ? roundDecimals(rirSum / rirN, 1) : null,
      completion: planned ? got / planned : 0,
    });
  }
  return out;
}

export function activityDays(sessions: WorkoutSession[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of sessions) if (s.status === 'completed') m.set(dayKey(s.startedAt), (m.get(dayKey(s.startedAt)) ?? 0) + 1);
  return m;
}

export interface EffortPoint {
  date: number;
  sessionRpe: number | null;
  avgRir: number | null;
}

export function effortSeries(sessions: WorkoutSession[]): EffortPoint[] {
  return [...sessions]
    .filter((s) => s.status === 'completed')
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((s) => ({ date: s.startedAt, sessionRpe: s.sessionRpe, avgRir: sessionTotals(s).avgRir }));
}

/** Sessions of the same program day, oldest first, for side-by-side comparison. */
export function equivalentSessions(sessions: WorkoutSession[], programDayId: string): WorkoutSession[] {
  return sessions
    .filter((s) => s.status === 'completed' && s.programDayId === programDayId)
    .sort((a, b) => a.startedAt - b.startedAt);
}

/** Simple linear-regression slope per point; used to describe trends honestly. */
export function trendSlope(values: number[]): number | null {
  const pts = values.map((v, i) => [i, v] as const).filter(([, v]) => Number.isFinite(v));
  if (pts.length < 3) return null;
  const n = pts.length;
  const sx = pts.reduce((a, [x]) => a + x, 0);
  const sy = pts.reduce((a, [, y]) => a + y, 0);
  const sxx = pts.reduce((a, [x]) => a + x * x, 0);
  const sxy = pts.reduce((a, [x, y]) => a + x * y, 0);
  const den = n * sxx - sx * sx;
  return den === 0 ? null : (n * sxy - sx * sy) / den;
}

// ---------------------------------------------------------------------------
// Period aggregates for the Progress tab
// ---------------------------------------------------------------------------

export type Bucket = 'day' | 'week' | 'month';

/** Bucket size that keeps a readable number of columns for the range. */
export function bucketFor(from: number, to: number): Bucket {
  const days = (to - from) / DAY_MS;
  if (days <= 16) return 'day';
  if (days <= 190) return 'week';
  return 'month';
}

export function startOfBucket(ts: number, bucket: Bucket, weekStartsOn: 0 | 1 = 1): number {
  if (bucket === 'day') return startOfDay(ts);
  if (bucket === 'week') return startOfWeek(ts, weekStartsOn);
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}

function nextBucket(ts: number, bucket: Bucket): number {
  if (bucket === 'day') return addDays(ts, 1);
  if (bucket === 'week') return addDays(ts, 7);
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
}

export interface BucketPoint extends Omit<WeeklyPoint, 'weekStart'> {
  start: number;
}

/** Totals per day, week or month between `from` and `to` (empty buckets included). */
export function bucketSeries(sessions: WorkoutSession[], from: number, to: number, bucket: Bucket, weekStartsOn: 0 | 1 = 1): BucketPoint[] {
  const points: BucketPoint[] = [];
  const idx = new Map<number, BucketPoint>();
  for (let b = startOfBucket(from, bucket, weekStartsOn); b <= to; b = nextBucket(b, bucket)) {
    const p = { start: b, sessions: 0, sets: 0, reps: 0, volume: 0, durationMs: 0 };
    points.push(p);
    idx.set(b, p);
  }
  for (const s of sessions) {
    if (s.status !== 'completed' || s.startedAt < from || s.startedAt > to) continue;
    const p = idx.get(startOfBucket(s.startedAt, bucket, weekStartsOn));
    if (!p) continue;
    const t = sessionTotals(s);
    p.sessions++;
    p.sets += t.sets;
    p.reps += t.reps;
    p.volume = roundDecimals(p.volume + t.volume, 2);
    p.durationMs += t.durationMs;
  }
  return points;
}

export interface PeriodTotals {
  sessions: number;
  sets: number;
  reps: number;
  volume: number;
  durationMs: number;
}

export function sumTotals(sessions: WorkoutSession[]): PeriodTotals {
  const out: PeriodTotals = { sessions: 0, sets: 0, reps: 0, volume: 0, durationMs: 0 };
  for (const s of sessions) {
    if (s.status !== 'completed') continue;
    const t = sessionTotals(s);
    out.sessions++;
    out.sets += t.sets;
    out.reps += t.reps;
    out.volume = roundDecimals(out.volume + t.volume, 2);
    out.durationMs += t.durationMs;
  }
  return out;
}

export interface Adherence {
  /** Completed sessions of the program in the window. */
  done: number;
  /** Sessions the program's frequency implies for the window (an estimate). */
  expected: number;
  /** Performed / planned work sets in those sessions (0–1). */
  setRatio: number | null;
}

/**
 * Program adherence over [from, to], counted only since the program started.
 * `expected` = days per week × weeks elapsed: an estimate, labelled as such.
 */
export function programAdherence(
  sessions: WorkoutSession[],
  program: { id: string; startedAt: number | null; days: unknown[] },
  from: number,
  to: number,
): Adherence | null {
  if (program.startedAt == null || program.days.length === 0) return null;
  const start = Math.max(from, startOfDay(program.startedAt));
  if (start > to) return null;
  const own = sessions.filter((s) => s.status === 'completed' && s.programId === program.id && s.startedAt >= start && s.startedAt <= to);
  const weeks = Math.max(1, (to - start) / (7 * DAY_MS));
  const expected = Math.max(1, Math.round(program.days.length * weeks));
  let planned = 0;
  let done = 0;
  for (const s of own) {
    const t = sessionTotals(s);
    planned += t.plannedSets;
    done += t.sets;
  }
  return { done: own.length, expected, setRatio: planned ? done / planned : null };
}

export interface PerformedExercise {
  exerciseId: string;
  name: string;
  sessions: number;
  lastDate: number;
  tracking: SessionExercise['config']['tracking'];
}

/** Exercises with at least one performed work set, most recent first. */
export function performedExercises(sessions: WorkoutSession[]): PerformedExercise[] {
  const map = new Map<string, PerformedExercise>();
  for (const s of sessions) {
    if (s.status !== 'completed') continue;
    const seen = new Set<string>();
    for (const e of s.exercises) {
      if (performedWorkSets(e).length === 0 || seen.has(e.exerciseId)) continue;
      seen.add(e.exerciseId);
      const prev = map.get(e.exerciseId);
      if (!prev) map.set(e.exerciseId, { exerciseId: e.exerciseId, name: e.exerciseName, sessions: 1, lastDate: s.startedAt, tracking: e.config.tracking });
      else {
        prev.sessions++;
        if (s.startedAt > prev.lastDate) {
          prev.lastDate = s.startedAt;
          prev.name = e.exerciseName;
          prev.tracking = e.config.tracking;
        }
      }
    }
  }
  return [...map.values()].sort((a, b) => b.lastDate - a.lastDate);
}
