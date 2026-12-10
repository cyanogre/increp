/**
 * Workout session state machine.
 *
 * `reduceWorkout` is a pure function: (state, action, ctx) → new state. The
 * store persists every resulting state to SQLite immediately, so a crash,
 * lock screen or OS kill can always resume from the last action. Undo is
 * implemented by the store keeping previous states.
 *
 * Timers are stored as absolute timestamps (`endsAt`), never as counters, so
 * they stay correct while the app is suspended.
 */
import { generateLadder } from './ladder';
import type {
  ID,
  PlannedSet,
  SessionExercise,
  SessionSet,
  SetConfiguration,
  SetStatus,
  WorkoutSession,
} from './types';
import { clamp, roundDecimals } from './units';

export interface WorkoutContext {
  now: number;
  newId: () => ID;
  loadStep: number;
}

export interface PlanItem {
  exerciseId: ID;
  exerciseName: string;
  programExerciseId: ID | null;
  config: SetConfiguration;
  /**
   * Loads to pre-fill when the configuration has no load (usually the loads
   * used last time for the same work-set index). Purely a convenience.
   */
  prefillLoads?: (number | null)[];
  /** Circuit key shared with neighbouring items (see domain/circuit.ts). */
  circuit?: string | null;
}

export interface CreateSessionInput {
  name: string;
  programId?: ID | null;
  programDayId?: ID | null;
  programWeek?: number | null;
  items: PlanItem[];
}

function plannedToSessionSet(p: PlannedSet, id: ID, prefill: number | null | undefined): SessionSet {
  const load = p.load ?? (p.kind === 'work' && prefill != null ? prefill : null);
  return {
    id,
    kind: p.kind,
    planned: { reps: p.reps, load, rir: p.rir, restSeconds: p.restSeconds },
    actual: { reps: null, load: null, rir: null },
    status: 'pending',
    modified: false,
    added: false,
    pain: false,
    completedAt: null,
  };
}

export function buildSessionExercise(item: PlanItem, ctx: WorkoutContext): SessionExercise {
  const planned = generateLadder(item.config, ctx.loadStep);
  return {
    id: ctx.newId(),
    exerciseId: item.exerciseId,
    exerciseName: item.exerciseName,
    programExerciseId: item.programExerciseId,
    config: item.config,
    substitutedFrom: null,
    circuit: item.circuit ?? null,
    status: 'pending',
    notes: '',
    sets: planned.map((p) =>
      plannedToSessionSet(p, ctx.newId(), p.kind === 'work' ? item.prefillLoads?.[p.index] : undefined),
    ),
  };
}

export function createSession(input: CreateSessionInput, ctx: WorkoutContext): WorkoutSession {
  const exercises = input.items.map((it) => buildSessionExercise(it, ctx));
  if (exercises[0]) exercises[0].status = 'active';
  return {
    id: ctx.newId(),
    programId: input.programId ?? null,
    programDayId: input.programDayId ?? null,
    programWeek: input.programWeek ?? null,
    name: input.name,
    status: 'active',
    startedAt: ctx.now,
    endedAt: null,
    pausedAt: null,
    pausedTotalMs: 0,
    currentExerciseIndex: 0,
    rest: null,
    notes: '',
    sessionRpe: null,
    exercises,
    updatedAt: ctx.now,
  };
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export type WorkoutAction =
  | { type: 'completeSet'; setId: ID; reps?: number | null; load?: number | null; rir?: number | null; pain?: boolean }
  | { type: 'editSetResult'; setId: ID; reps?: number | null; load?: number | null; rir?: number | null; pain?: boolean }
  | { type: 'editPlannedSet'; setId: ID; reps?: number; load?: number | null; restSeconds?: number; rir?: number | null }
  | { type: 'setRemainingLoad'; exerciseId: ID; load: number | null }
  | { type: 'addSet'; exerciseId: ID }
  | { type: 'removeSet'; setId: ID }
  | { type: 'skipSet'; setId: ID }
  | { type: 'reopenSet'; setId: ID }
  | { type: 'skipExercise'; exerciseId: ID }
  | { type: 'selectExercise'; index: number }
  | { type: 'substituteExercise'; exerciseId: ID; newExerciseId: ID; newName: string }
  | { type: 'addExercise'; item: PlanItem; afterIndex?: number }
  | { type: 'removeExercise'; exerciseId: ID }
  | { type: 'setRestDuration'; exerciseId: ID; seconds: number }
  | { type: 'startRest'; seconds: number; afterSetId?: ID | null }
  | { type: 'adjustRest'; deltaSeconds: number }
  | { type: 'skipRest' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'setNotes'; exerciseId?: ID; notes: string }
  | { type: 'setSessionRpe'; rpe: number | null }
  | { type: 'finish' }
  | { type: 'abandon' };

const isOpen = (s: WorkoutSession) => s.status === 'active' || s.status === 'paused';

function resultStatus(planned: number, actual: number): SetStatus {
  return actual >= planned ? 'done' : 'partial';
}

function sanitizeReps(v: number | null | undefined, fallback: number): number {
  if (v == null || !Number.isFinite(v)) return fallback;
  return clamp(Math.round(v), 0, 9999);
}

function sanitizeLoad(v: number | null | undefined, fallback: number | null): number | null {
  if (v === undefined) return fallback;
  if (v === null) return null;
  if (!Number.isFinite(v)) return fallback;
  return clamp(roundDecimals(v, 4), 0, 1000);
}

function sanitizeRir(v: number | null | undefined, fallback: number | null): number | null {
  if (v === undefined) return fallback;
  if (v === null) return null;
  if (!Number.isFinite(v)) return fallback;
  return clamp(Math.round(v), 0, 10);
}

function locateSet(state: WorkoutSession, setId: ID): { ei: number; si: number } | null {
  for (let ei = 0; ei < state.exercises.length; ei++) {
    const si = state.exercises[ei].sets.findIndex((s) => s.id === setId);
    if (si >= 0) return { ei, si };
  }
  return null;
}

function updateExercise(state: WorkoutSession, ei: number, fn: (e: SessionExercise) => SessionExercise): WorkoutSession {
  const exercises = state.exercises.slice();
  exercises[ei] = fn(exercises[ei]);
  return { ...state, exercises };
}

function exerciseStatusFromSets(e: SessionExercise, isCurrent: boolean): SessionExercise['status'] {
  if (e.sets.length === 0) return isCurrent ? 'active' : e.status === 'skipped' ? 'skipped' : 'pending';
  const pending = e.sets.some((s) => s.status === 'pending');
  if (pending) return isCurrent ? 'active' : 'pending';
  const anyDone = e.sets.some((s) => s.status === 'done' || s.status === 'partial');
  return anyDone ? 'done' : 'skipped';
}

/** Recompute exercise statuses and move the pointer to the next pending work. */
function normalize(state: WorkoutSession, preferIndex?: number): WorkoutSession {
  let idx = preferIndex ?? state.currentExerciseIndex;
  idx = clamp(idx, 0, Math.max(0, state.exercises.length - 1));
  const hasPending = (i: number) => state.exercises[i]?.sets.some((s) => s.status === 'pending');
  if (preferIndex === undefined && state.exercises.length > 0 && !hasPending(idx)) {
    // Look forward first, then wrap around to anything left behind.
    const n = state.exercises.length;
    for (let k = 1; k <= n; k++) {
      const j = (idx + k) % n;
      if (hasPending(j)) {
        idx = j;
        break;
      }
    }
  }
  const exercises = state.exercises.map((e, i) => {
    const status = exerciseStatusFromSets(e, i === idx);
    return status === e.status ? e : { ...e, status };
  });
  return { ...state, exercises, currentExerciseIndex: idx };
}

function anyPending(state: WorkoutSession): boolean {
  return state.exercises.some((e) => e.sets.some((s) => s.status === 'pending'));
}

function stamp(state: WorkoutSession, ctx: WorkoutContext): WorkoutSession {
  return { ...state, updatedAt: ctx.now };
}

export function reduceWorkout(state: WorkoutSession, action: WorkoutAction, ctx: WorkoutContext): WorkoutSession {
  if (!isOpen(state) && action.type !== 'setNotes' && action.type !== 'setSessionRpe' && action.type !== 'editSetResult') {
    return state;
  }
  switch (action.type) {
    case 'completeSet': {
      const loc = locateSet(state, action.setId);
      if (!loc) return state;
      const set = state.exercises[loc.ei].sets[loc.si];
      const reps = sanitizeReps(action.reps, set.planned.reps);
      const load = sanitizeLoad(action.load, set.planned.load);
      const rir = sanitizeRir(action.rir, null);
      const done: SessionSet = {
        ...set,
        actual: { reps, load, rir },
        status: resultStatus(set.planned.reps, reps),
        pain: action.pain ?? set.pain,
        completedAt: ctx.now,
      };
      let next = updateExercise(state, loc.ei, (e) => {
        const sets = e.sets.slice();
        sets[loc.si] = done;
        // Carry a changed load forward to the remaining pending sets of the
        // same kind when they were planned with the same load as this one.
        if (load !== set.planned.load && set.kind === 'work') {
          for (let i = loc.si + 1; i < sets.length; i++) {
            const s = sets[i];
            if (s.status === 'pending' && s.kind === 'work' && s.planned.load === set.planned.load) {
              sets[i] = { ...s, planned: { ...s.planned, load }, modified: true };
            }
          }
        }
        return { ...e, sets };
      });
      // In a circuit, a work set hands over to the next exercise of the round;
      // otherwise stay on this exercise while it has pending sets.
      const hop = set.kind === 'work' ? nextInCircuit(next, loc.ei) : null;
      let rest = set.planned.restSeconds;
      if (hop) {
        next = normalize(next, hop.index);
        // Closing a round: rest at least as long as the round rest.
        if (hop.wrapped) rest = Math.max(rest, roundRestSeconds(next, loc.ei));
      } else {
        const stillPending = next.exercises[loc.ei].sets.some((s) => s.status === 'pending');
        next = stillPending ? normalize(next, loc.ei) : normalize({ ...next, currentExerciseIndex: loc.ei });
      }
      next = {
        ...next,
        rest:
          anyPending(next) && rest > 0
            ? { startedAt: ctx.now, endsAt: ctx.now + rest * 1000, afterSetId: set.id }
            : null,
      };
      return stamp(next, ctx);
    }
    case 'editSetResult': {
      const loc = locateSet(state, action.setId);
      if (!loc) return state;
      const set = state.exercises[loc.ei].sets[loc.si];
      if (set.status === 'pending' || set.status === 'skipped') return state;
      const reps = sanitizeReps(action.reps === undefined ? set.actual.reps : action.reps, set.actual.reps ?? set.planned.reps);
      const load = sanitizeLoad(action.load, set.actual.load);
      const rir = sanitizeRir(action.rir, set.actual.rir);
      const updated: SessionSet = {
        ...set,
        actual: { reps, load, rir },
        status: resultStatus(set.planned.reps, reps),
        pain: action.pain ?? set.pain,
      };
      return stamp(
        updateExercise(state, loc.ei, (e) => ({ ...e, sets: e.sets.map((s, i) => (i === loc.si ? updated : s)) })),
        ctx,
      );
    }
    case 'editPlannedSet': {
      const loc = locateSet(state, action.setId);
      if (!loc) return state;
      const set = state.exercises[loc.ei].sets[loc.si];
      if (set.status !== 'pending') return state;
      const planned = {
        reps: action.reps === undefined ? set.planned.reps : Math.max(1, sanitizeReps(action.reps, set.planned.reps)),
        load: sanitizeLoad(action.load, set.planned.load),
        restSeconds:
          action.restSeconds === undefined ? set.planned.restSeconds : clamp(Math.round(action.restSeconds), 0, 1800),
        rir: sanitizeRir(action.rir, set.planned.rir),
      };
      const changed =
        planned.reps !== set.planned.reps ||
        planned.load !== set.planned.load ||
        planned.restSeconds !== set.planned.restSeconds ||
        planned.rir !== set.planned.rir;
      if (!changed) return state;
      return stamp(
        updateExercise(state, loc.ei, (e) => ({
          ...e,
          sets: e.sets.map((s, i) => (i === loc.si ? { ...s, planned, modified: true } : s)),
        })),
        ctx,
      );
    }
    case 'setRemainingLoad': {
      const ei = state.exercises.findIndex((e) => e.id === action.exerciseId);
      if (ei < 0) return state;
      const load = sanitizeLoad(action.load, null);
      return stamp(
        updateExercise(state, ei, (e) => ({
          ...e,
          sets: e.sets.map((s) =>
            s.status === 'pending' && s.kind === 'work' && s.planned.load !== load
              ? { ...s, planned: { ...s.planned, load }, modified: true }
              : s,
          ),
        })),
        ctx,
      );
    }
    case 'addSet': {
      const ei = state.exercises.findIndex((e) => e.id === action.exerciseId);
      if (ei < 0) return state;
      const e = state.exercises[ei];
      const work = e.sets.filter((s) => s.kind === 'work');
      const last = work[work.length - 1];
      const reps = last ? Math.max(1, last.planned.reps + e.config.repIncrement) : Math.max(1, e.config.startReps);
      const load = last ? (last.actual.load ?? last.planned.load) : e.config.startLoad;
      const added: SessionSet = {
        id: ctx.newId(),
        kind: 'work',
        planned: {
          reps,
          load,
          rir: last?.planned.rir ?? e.config.targetRir,
          restSeconds: last?.planned.restSeconds ?? e.config.restSeconds,
        },
        actual: { reps: null, load: null, rir: null },
        status: 'pending',
        modified: false,
        added: true,
        pain: false,
        completedAt: null,
      };
      const next = updateExercise(state, ei, (ex) => ({ ...ex, sets: [...ex.sets, added] }));
      return stamp(normalize(next, ei), ctx);
    }
    case 'removeSet': {
      const loc = locateSet(state, action.setId);
      if (!loc) return state;
      const set = state.exercises[loc.ei].sets[loc.si];
      if (set.status !== 'pending') return state; // history is never deleted
      const next = updateExercise(state, loc.ei, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== action.setId) }));
      return stamp(normalize(next), ctx);
    }
    case 'skipSet': {
      const loc = locateSet(state, action.setId);
      if (!loc) return state;
      const set = state.exercises[loc.ei].sets[loc.si];
      if (set.status !== 'pending') return state;
      const next = updateExercise(state, loc.ei, (e) => ({
        ...e,
        sets: e.sets.map((s) => (s.id === action.setId ? { ...s, status: 'skipped' as const, completedAt: ctx.now } : s)),
      }));
      const stillPending = next.exercises[loc.ei].sets.some((s) => s.status === 'pending');
      return stamp(stillPending ? normalize(next, loc.ei) : normalize({ ...next, currentExerciseIndex: loc.ei }), ctx);
    }
    case 'reopenSet': {
      const loc = locateSet(state, action.setId);
      if (!loc) return state;
      const next = updateExercise(state, loc.ei, (e) => ({
        ...e,
        sets: e.sets.map((s) =>
          s.id === action.setId
            ? { ...s, status: 'pending' as const, actual: { reps: null, load: null, rir: null }, completedAt: null }
            : s,
        ),
      }));
      return stamp(normalize({ ...next, rest: null }, loc.ei), ctx);
    }
    case 'skipExercise': {
      const ei = state.exercises.findIndex((e) => e.id === action.exerciseId);
      if (ei < 0) return state;
      const next = updateExercise(state, ei, (e) => ({
        ...e,
        sets: e.sets.map((s) => (s.status === 'pending' ? { ...s, status: 'skipped' as const, completedAt: ctx.now } : s)),
      }));
      return stamp(normalize({ ...next, rest: null, currentExerciseIndex: ei }), ctx);
    }
    case 'selectExercise': {
      if (action.index < 0 || action.index >= state.exercises.length) return state;
      return stamp(normalize(state, action.index), ctx);
    }
    case 'substituteExercise': {
      const ei = state.exercises.findIndex((e) => e.id === action.exerciseId);
      if (ei < 0) return state;
      const e = state.exercises[ei];
      if (e.exerciseId === action.newExerciseId) return state;
      const started = e.sets.some((s) => s.status === 'done' || s.status === 'partial');
      const resetLoads = (sets: SessionSet[]) =>
        sets.map((s) => ({
          ...s,
          id: ctx.newId(),
          planned: { ...s.planned, load: null },
          modified: s.modified,
        }));
      if (!started) {
        const replaced: SessionExercise = {
          ...e,
          exerciseId: action.newExerciseId,
          exerciseName: action.newName,
          substitutedFrom: e.substitutedFrom ?? e.exerciseId,
          sets: e.sets.map((s) => (s.status === 'pending' ? { ...s, planned: { ...s.planned, load: null } } : s)),
        };
        return stamp(normalize({ ...state, exercises: state.exercises.map((x, i) => (i === ei ? replaced : x)) }, ei), ctx);
      }
      // Keep the performed part of the original exercise, move the remaining
      // planned sets to the substitute so history stays truthful.
      const pending = e.sets.filter((s) => s.status === 'pending');
      const kept: SessionExercise = { ...e, sets: e.sets.filter((s) => s.status !== 'pending') };
      const substitute: SessionExercise = {
        ...e,
        id: ctx.newId(),
        exerciseId: action.newExerciseId,
        exerciseName: action.newName,
        substitutedFrom: e.exerciseId,
        notes: '',
        sets: resetLoads(pending),
      };
      const exercises = state.exercises.slice();
      exercises.splice(ei, 1, kept, substitute);
      return stamp(normalize({ ...state, exercises }, ei + 1), ctx);
    }
    case 'addExercise': {
      const ex = buildSessionExercise(action.item, ctx);
      const exercises = state.exercises.slice();
      const at = action.afterIndex == null ? exercises.length : clamp(action.afterIndex + 1, 0, exercises.length);
      exercises.splice(at, 0, ex);
      // If everything else is finished, jump straight to the new exercise.
      const pref = anyPending(state) ? undefined : at;
      return stamp(normalize({ ...state, exercises }, pref), ctx);
    }
    case 'removeExercise': {
      const ei = state.exercises.findIndex((e) => e.id === action.exerciseId);
      if (ei < 0) return state;
      const e = state.exercises[ei];
      if (e.sets.some((s) => s.status === 'done' || s.status === 'partial')) return state;
      const exercises = state.exercises.filter((x) => x.id !== action.exerciseId);
      const idx = Math.min(state.currentExerciseIndex, Math.max(0, exercises.length - 1));
      return stamp(normalize({ ...state, exercises, currentExerciseIndex: idx }), ctx);
    }
    case 'setRestDuration': {
      const ei = state.exercises.findIndex((e) => e.id === action.exerciseId);
      if (ei < 0) return state;
      const seconds = clamp(Math.round(action.seconds), 0, 1800);
      return stamp(
        updateExercise(state, ei, (e) => ({
          ...e,
          sets: e.sets.map((s) =>
            s.status === 'pending' && s.planned.restSeconds !== seconds
              ? { ...s, planned: { ...s.planned, restSeconds: seconds }, modified: true }
              : s,
          ),
        })),
        ctx,
      );
    }
    case 'startRest': {
      const seconds = clamp(Math.round(action.seconds), 0, 1800);
      return stamp(
        { ...state, rest: seconds > 0 ? { startedAt: ctx.now, endsAt: ctx.now + seconds * 1000, afterSetId: action.afterSetId ?? null } : null },
        ctx,
      );
    }
    case 'adjustRest': {
      if (!state.rest) return state;
      const endsAt = Math.max(ctx.now, state.rest.endsAt + action.deltaSeconds * 1000);
      return stamp({ ...state, rest: endsAt <= ctx.now ? null : { ...state.rest, endsAt } }, ctx);
    }
    case 'skipRest':
      return state.rest ? stamp({ ...state, rest: null }, ctx) : state;
    case 'pause':
      if (state.status !== 'active') return state;
      return stamp({ ...state, status: 'paused', pausedAt: ctx.now }, ctx);
    case 'resume': {
      if (state.status !== 'paused' || state.pausedAt == null) return state;
      const delta = Math.max(0, ctx.now - state.pausedAt);
      return stamp(
        {
          ...state,
          status: 'active',
          pausedAt: null,
          pausedTotalMs: state.pausedTotalMs + delta,
          rest: state.rest ? { ...state.rest, startedAt: state.rest.startedAt + delta, endsAt: state.rest.endsAt + delta } : null,
        },
        ctx,
      );
    }
    case 'setNotes': {
      if (!action.exerciseId) return stamp({ ...state, notes: action.notes.slice(0, 4000) }, ctx);
      const ei = state.exercises.findIndex((e) => e.id === action.exerciseId);
      if (ei < 0) return state;
      return stamp(updateExercise(state, ei, (e) => ({ ...e, notes: action.notes.slice(0, 4000) })), ctx);
    }
    case 'setSessionRpe':
      return stamp(
        { ...state, sessionRpe: action.rpe == null ? null : clamp(Math.round(action.rpe), 1, 10) },
        ctx,
      );
    case 'finish':
    case 'abandon': {
      const pausedExtra = state.status === 'paused' && state.pausedAt != null ? Math.max(0, ctx.now - state.pausedAt) : 0;
      const exercises = state.exercises.map((e) => {
        const sets = e.sets.map((s) => (s.status === 'pending' ? { ...s, status: 'skipped' as const } : s));
        const anyDone = sets.some((s) => s.status === 'done' || s.status === 'partial');
        return { ...e, sets, status: (anyDone ? 'done' : 'skipped') as SessionExercise['status'] };
      });
      return stamp(
        {
          ...state,
          exercises,
          status: action.type === 'finish' ? 'completed' : 'abandoned',
          endedAt: ctx.now,
          pausedAt: null,
          pausedTotalMs: state.pausedTotalMs + pausedExtra,
          rest: null,
        },
        ctx,
      );
    }
    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Circuits
// ---------------------------------------------------------------------------

/** Indices of the exercises that share a circuit with exercise `ei` (in order). */
export function circuitMembers(state: Pick<WorkoutSession, 'exercises'>, ei: number): number[] {
  const key = state.exercises[ei]?.circuit;
  if (!key) return [];
  const out: number[] = [];
  state.exercises.forEach((e, i) => {
    if (e.circuit === key) out.push(i);
  });
  return out.length >= 2 ? out : [];
}

/**
 * Next exercise of the circuit with pending sets after exercise `ei`, going
 * round in order. `wrapped` is true when that closes a round (back to an
 * earlier exercise, or to the same one). Null outside a circuit or when the
 * circuit has nothing left.
 */
export function nextInCircuit(
  state: Pick<WorkoutSession, 'exercises'>,
  ei: number,
): { index: number; wrapped: boolean } | null {
  const members = circuitMembers(state, ei);
  if (members.length === 0) return null;
  const pos = members.indexOf(ei);
  const pending = (i: number) => state.exercises[i].sets.some((s) => s.status === 'pending');
  for (let k = 1; k <= members.length; k++) {
    const j = members[(pos + k) % members.length];
    if (pending(j)) return { index: j, wrapped: pos + k >= members.length };
  }
  return null;
}

/** Rest between rounds: the rest configured on the circuit's last exercise. */
export function roundRestSeconds(state: Pick<WorkoutSession, 'exercises'>, ei: number): number {
  const members = circuitMembers(state, ei);
  const last = state.exercises[members[members.length - 1] ?? ei];
  return last?.config.restSeconds ?? 0;
}

/** Round number (1-based) and total rounds for the circuit of exercise `ei`. */
export function circuitRound(
  state: Pick<WorkoutSession, 'exercises'>,
  ei: number,
): { round: number; rounds: number; size: number; position: number } | null {
  const members = circuitMembers(state, ei);
  if (members.length === 0) return null;
  const work = (i: number) => state.exercises[i].sets.filter((s) => s.kind === 'work');
  const rounds = Math.max(...members.map((i) => work(i).length));
  const doneHere = work(ei).filter((s) => s.status !== 'pending').length;
  return { round: Math.min(rounds, doneHere + 1), rounds, size: members.length, position: members.indexOf(ei) + 1 };
}

export function currentExercise(state: WorkoutSession): SessionExercise | null {
  return state.exercises[state.currentExerciseIndex] ?? null;
}

export function currentSet(state: WorkoutSession): SessionSet | null {
  const e = currentExercise(state);
  return e?.sets.find((s) => s.status === 'pending') ?? null;
}

export function activeElapsedMs(state: WorkoutSession, now: number): number {
  const end = state.endedAt ?? now;
  const pausedNow = state.status === 'paused' && state.pausedAt != null ? end - state.pausedAt : 0;
  return Math.max(0, end - state.startedAt - state.pausedTotalMs - pausedNow);
}

export function restRemainingMs(state: WorkoutSession, now: number): number {
  if (!state.rest) return 0;
  const ref = state.status === 'paused' && state.pausedAt != null ? state.pausedAt : now;
  return Math.max(0, state.rest.endsAt - ref);
}

export interface SessionProgress {
  totalSets: number;
  resolvedSets: number;
  doneSets: number;
  partialSets: number;
  skippedSets: number;
  ratio: number;
}

export function sessionProgress(state: WorkoutSession, includeWarmups = false): SessionProgress {
  let total = 0,
    done = 0,
    partial = 0,
    skipped = 0;
  for (const e of state.exercises) {
    for (const s of e.sets) {
      if (!includeWarmups && s.kind === 'warmup') continue;
      total++;
      if (s.status === 'done') done++;
      else if (s.status === 'partial') partial++;
      else if (s.status === 'skipped') skipped++;
    }
  }
  const resolved = done + partial + skipped;
  return { totalSets: total, resolvedSets: resolved, doneSets: done, partialSets: partial, skippedSets: skipped, ratio: total ? resolved / total : 0 };
}

/** Total kg·reps actually lifted in work sets. */
export function sessionVolume(state: Pick<WorkoutSession, 'exercises'>): number {
  let v = 0;
  for (const e of state.exercises)
    for (const s of e.sets)
      if (s.kind === 'work' && (s.status === 'done' || s.status === 'partial') && s.actual.load && s.actual.reps)
        v += s.actual.load * s.actual.reps;
  return roundDecimals(v, 2);
}

export function exerciseVolume(e: SessionExercise): number {
  let v = 0;
  for (const s of e.sets)
    if (s.kind === 'work' && (s.status === 'done' || s.status === 'partial') && s.actual.load && s.actual.reps)
      v += s.actual.load * s.actual.reps;
  return roundDecimals(v, 2);
}

export function sessionTotalReps(state: Pick<WorkoutSession, 'exercises'>): number {
  let r = 0;
  for (const e of state.exercises)
    for (const s of e.sets) if (s.kind === 'work' && (s.status === 'done' || s.status === 'partial')) r += s.actual.reps ?? 0;
  return r;
}
