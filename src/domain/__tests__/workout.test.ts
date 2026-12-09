import { describe, expect, it } from 'vitest';
import {
  activeElapsedMs,
  currentExercise,
  currentSet,
  reduceWorkout,
  restRemainingMs,
  sessionProgress,
  sessionVolume,
} from '../workout';
import { counterIds, ctx, item, session } from './helpers';

const ids = counterIds('n');
const at = (now: number) => ({ now, newId: ids, loadStep: 2.5 });

function bench() {
  return session([
    item('bench', { startReps: 3, repIncrement: 1, setCount: 5, startLoad: 60, restSeconds: 120 }),
    item('curl', { startReps: 6, repIncrement: 2, setCount: 3, restSeconds: 60 }),
  ]);
}

describe('session creation', () => {
  it('materializes the ladder as planned sets', () => {
    const s = bench();
    expect(s.exercises[0].sets.map((x) => x.planned.reps)).toEqual([3, 4, 5, 6, 7]);
    expect(s.exercises[0].sets.every((x) => x.planned.load === 60)).toBe(true);
    expect(s.exercises[0].status).toBe('active');
    expect(currentSet(s)?.planned.reps).toBe(3);
  });
  it('pre-fills loads from history when the config has none', () => {
    const s = session([item('row', { startReps: 5, setCount: 3 }, { prefillLoads: [40, 42.5, null] })]);
    expect(s.exercises[0].sets.map((x) => x.planned.load)).toEqual([40, 42.5, null]);
  });
});

describe('completing sets', () => {
  it('one tap completes with the planned values and starts the rest timer', () => {
    let s = bench();
    const first = currentSet(s)!;
    s = reduceWorkout(s, { type: 'completeSet', setId: first.id }, at(2_000_000));
    const done = s.exercises[0].sets[0];
    expect(done.status).toBe('done');
    expect(done.actual).toEqual({ reps: 3, load: 60, rir: null });
    expect(s.rest?.endsAt).toBe(2_000_000 + 120_000);
    expect(currentSet(s)?.planned.reps).toBe(4);
  });
  it('fewer reps → partial, more reps → done', () => {
    let s = bench();
    const [a, b] = s.exercises[0].sets;
    s = reduceWorkout(s, { type: 'completeSet', setId: a.id, reps: 2 }, at(1));
    s = reduceWorkout(s, { type: 'completeSet', setId: b.id, reps: 6 }, at(2));
    expect(s.exercises[0].sets[0].status).toBe('partial');
    expect(s.exercises[0].sets[1].status).toBe('done');
    expect(s.exercises[0].sets[1].actual.reps).toBe(6);
  });
  it('a changed load carries forward to remaining sets planned with the same load', () => {
    let s = bench();
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id, load: 57.5 }, at(1));
    expect(s.exercises[0].sets.slice(1).map((x) => x.planned.load)).toEqual([57.5, 57.5, 57.5, 57.5]);
    expect(s.exercises[0].sets[1].modified).toBe(true);
  });
  it('advances to the next exercise after the last set', () => {
    let s = bench();
    for (const set of s.exercises[0].sets) s = reduceWorkout(s, { type: 'completeSet', setId: set.id }, at(1));
    expect(s.exercises[0].status).toBe('done');
    expect(currentExercise(s)?.exerciseId).toBe('curl');
  });
  it('no rest timer after the very last set', () => {
    let s = session([item('a', { setCount: 1 })]);
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id }, at(1));
    expect(s.rest).toBeNull();
  });
  it('rejects invalid input values', () => {
    let s = bench();
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id, reps: -4, load: -10 }, at(1));
    expect(s.exercises[0].sets[0].actual.reps).toBe(0);
    expect(s.exercises[0].sets[0].actual.load).toBe(0);
  });
});

describe('editing during the session', () => {
  it('edits planned values of pending sets and marks them modified', () => {
    let s = bench();
    const id = s.exercises[0].sets[2].id;
    s = reduceWorkout(s, { type: 'editPlannedSet', setId: id, reps: 8, load: 65 }, at(1));
    expect(s.exercises[0].sets[2].planned).toMatchObject({ reps: 8, load: 65 });
    expect(s.exercises[0].sets[2].modified).toBe(true);
  });
  it('cannot edit the plan of an already completed set', () => {
    let s = bench();
    const id = s.exercises[0].sets[0].id;
    s = reduceWorkout(s, { type: 'completeSet', setId: id }, at(1));
    const before = s;
    s = reduceWorkout(s, { type: 'editPlannedSet', setId: id, reps: 20 }, at(2));
    expect(s).toBe(before);
  });
  it('adds a set continuing the ladder', () => {
    let s = bench();
    s = reduceWorkout(s, { type: 'addSet', exerciseId: s.exercises[0].id }, at(1));
    const last = s.exercises[0].sets.at(-1)!;
    expect(last.planned.reps).toBe(8);
    expect(last.added).toBe(true);
  });
  it('removes only pending sets', () => {
    let s = bench();
    const [a, , , , e] = s.exercises[0].sets;
    s = reduceWorkout(s, { type: 'completeSet', setId: a.id }, at(1));
    s = reduceWorkout(s, { type: 'removeSet', setId: a.id }, at(2));
    expect(s.exercises[0].sets).toHaveLength(5);
    s = reduceWorkout(s, { type: 'removeSet', setId: e.id }, at(3));
    expect(s.exercises[0].sets).toHaveLength(4);
  });
  it('skips sets and exercises', () => {
    let s = bench();
    s = reduceWorkout(s, { type: 'skipSet', setId: s.exercises[0].sets[0].id }, at(1));
    expect(s.exercises[0].sets[0].status).toBe('skipped');
    s = reduceWorkout(s, { type: 'skipExercise', exerciseId: s.exercises[0].id }, at(2));
    expect(s.exercises[0].status).toBe('skipped');
    expect(currentExercise(s)?.exerciseId).toBe('curl');
  });
  it('substitutes an untouched exercise in place', () => {
    let s = bench();
    s = reduceWorkout(s, { type: 'substituteExercise', exerciseId: s.exercises[0].id, newExerciseId: 'db-bench', newName: 'DB' }, at(1));
    expect(s.exercises[0].exerciseId).toBe('db-bench');
    expect(s.exercises[0].substitutedFrom).toBe('bench');
    expect(s.exercises[0].sets.every((x) => x.planned.load === null)).toBe(true);
  });
  it('substituting a started exercise keeps the performed sets truthful', () => {
    let s = bench();
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id }, at(1));
    s = reduceWorkout(s, { type: 'substituteExercise', exerciseId: s.exercises[0].id, newExerciseId: 'db-bench', newName: 'DB' }, at(2));
    expect(s.exercises).toHaveLength(3);
    expect(s.exercises[0].exerciseId).toBe('bench');
    expect(s.exercises[0].sets).toHaveLength(1);
    expect(s.exercises[1].exerciseId).toBe('db-bench');
    expect(s.exercises[1].sets.map((x) => x.planned.reps)).toEqual([4, 5, 6, 7]);
    expect(currentExercise(s)?.exerciseId).toBe('db-bench');
  });
  it('changes rest for remaining sets', () => {
    let s = bench();
    s = reduceWorkout(s, { type: 'setRestDuration', exerciseId: s.exercises[0].id, seconds: 180 }, at(1));
    expect(s.exercises[0].sets.every((x) => x.planned.restSeconds === 180)).toBe(true);
  });
});

describe('timers, pause and finish', () => {
  it('pausing freezes the rest timer and the elapsed time', () => {
    let s = session([item('a', { setCount: 3, restSeconds: 100 })], ctx(0));
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id }, at(10_000));
    expect(restRemainingMs(s, 30_000)).toBe(80_000);
    s = reduceWorkout(s, { type: 'pause' }, at(30_000));
    expect(restRemainingMs(s, 90_000)).toBe(80_000);
    expect(activeElapsedMs(s, 90_000)).toBe(30_000);
    s = reduceWorkout(s, { type: 'resume' }, at(90_000));
    expect(restRemainingMs(s, 100_000)).toBe(70_000);
    expect(activeElapsedMs(s, 100_000)).toBe(40_000);
  });
  it('adjusts and skips rest', () => {
    let s = session([item('a', { setCount: 3, restSeconds: 60 })], ctx(0));
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id }, at(0));
    s = reduceWorkout(s, { type: 'adjustRest', deltaSeconds: 15 }, at(1000));
    expect(s.rest?.endsAt).toBe(75_000);
    s = reduceWorkout(s, { type: 'skipRest' }, at(2000));
    expect(s.rest).toBeNull();
  });
  it('finishing early marks pending sets as skipped, keeping history', () => {
    let s = bench();
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id }, at(1));
    s = reduceWorkout(s, { type: 'finish' }, at(2));
    expect(s.status).toBe('completed');
    expect(s.exercises[0].sets[0].status).toBe('done');
    expect(s.exercises[0].sets.slice(1).every((x) => x.status === 'skipped')).toBe(true);
    expect(s.exercises[1].status).toBe('skipped');
    const p = sessionProgress(s);
    expect(p.doneSets).toBe(1);
    expect(p.skippedSets).toBe(7);
  });
  it('ignores actions on closed sessions except result edits and notes', () => {
    let s = bench();
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id }, at(1));
    s = reduceWorkout(s, { type: 'finish' }, at(2));
    const closed = s;
    expect(reduceWorkout(s, { type: 'addSet', exerciseId: s.exercises[0].id }, at(3))).toBe(closed);
    s = reduceWorkout(s, { type: 'editSetResult', setId: s.exercises[0].sets[0].id, reps: 2 }, at(4));
    expect(s.exercises[0].sets[0].status).toBe('partial');
  });
  it('computes volume only from performed loaded work sets', () => {
    let s = bench();
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[0].id }, at(1));
    s = reduceWorkout(s, { type: 'completeSet', setId: s.exercises[0].sets[1].id, reps: 2 }, at(2));
    expect(sessionVolume(s)).toBe(60 * 3 + 60 * 2);
  });
});
