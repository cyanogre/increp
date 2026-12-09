import { describe, expect, it } from 'vitest';
import { addDays, bucketFor, bucketSeries, performedExercises, programAdherence, startOfDay, sumTotals, DAY_MS } from '../stats';
import type { WorkoutSession } from '../types';
import { reduceWorkout } from '../workout';
import { counterIds, ctx, item, session } from './helpers';

const T0 = new Date(2026, 2, 2, 10).getTime(); // Monday 2 March 2026, 10:00

function done(at: number, exercises: string[] = ['a'], opts: { load?: number; programId?: string; skipLast?: boolean } = {}): WorkoutSession {
  const ids = counterIds(`x${at}-`);
  let s = session(exercises.map((e) => item(e, { startReps: 5, repIncrement: 1, setCount: 3, startLoad: opts.load ?? 20 })), ctx(at, ids));
  s = { ...s, programId: opts.programId ?? null };
  const all = s.exercises.flatMap((e) => e.sets);
  all.forEach((st, i) => {
    if (opts.skipLast && i === all.length - 1) s = reduceWorkout(s, { type: 'skipSet', setId: st.id }, ctx(at + i * 1000, ids));
    else s = reduceWorkout(s, { type: 'completeSet', setId: st.id }, ctx(at + i * 1000, ids));
  });
  return reduceWorkout(s, { type: 'finish' }, ctx(at + 30 * 60_000, ids));
}

describe('period statistics', () => {
  it('chooses readable buckets', () => {
    expect(bucketFor(T0, T0 + 6 * DAY_MS)).toBe('day');
    expect(bucketFor(T0, T0 + 90 * DAY_MS)).toBe('week');
    expect(bucketFor(T0, T0 + 365 * DAY_MS)).toBe('month');
  });

  it('fills empty buckets and sums the sessions in each', () => {
    const sessions = [done(T0), done(addDays(T0, 1)), done(addDays(T0, 8))];
    const days = bucketSeries(sessions, startOfDay(T0), addDays(T0, 6), 'day');
    expect(days).toHaveLength(7);
    expect(days.map((d) => d.sessions)).toEqual([1, 1, 0, 0, 0, 0, 0]);
    const weeks = bucketSeries(sessions, startOfDay(T0), addDays(T0, 13), 'week');
    expect(weeks.map((w) => w.sessions)).toEqual([2, 1]);
    expect(weeks[0].sets).toBe(6);
    expect(weeks[0].reps).toBe(2 * (5 + 6 + 7));
    const months = bucketSeries(sessions, startOfDay(T0), addDays(T0, 40), 'month');
    expect(months).toHaveLength(2);
    expect(months[0].sessions).toBe(3);
  });

  it('sums period totals from recorded sets only', () => {
    const t = sumTotals([done(T0, ['a'], { skipLast: true })]);
    expect(t.sessions).toBe(1);
    expect(t.sets).toBe(2);
    expect(t.reps).toBe(11);
    expect(t.volume).toBe(220);
  });

  it('estimates adherence only since the program started', () => {
    const p = { id: 'p1', startedAt: T0, days: [1, 2, 3] };
    const sessions = [done(T0, ['a'], { programId: 'p1' }), done(addDays(T0, 2), ['a'], { programId: 'p1', skipLast: true }), done(addDays(T0, 3))];
    const a = programAdherence(sessions, p, startOfDay(addDays(T0, -30)), addDays(T0, 7))!;
    expect(a.done).toBe(2);
    expect(a.expected).toBe(3);
    expect(a.setRatio).toBeCloseTo(5 / 6);
    expect(programAdherence(sessions, { ...p, startedAt: null }, T0, addDays(T0, 7))).toBeNull();
  });

  it('lists performed exercises, most recent first', () => {
    const list = performedExercises([done(T0, ['a', 'b']), done(addDays(T0, 3), ['b'])]);
    expect(list.map((e) => [e.exerciseId, e.sessions])).toEqual([
      ['b', 2],
      ['a', 1],
    ]);
  });
});
