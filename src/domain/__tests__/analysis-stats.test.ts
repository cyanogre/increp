import { describe, expect, it } from 'vitest';
import { analyzeProgram, type ExerciseMeta } from '../analysis';
import { defaultSetConfiguration } from '../ladder';
import { exerciseSeries, muscleWorkload, startOfWeek, weeklySeries } from '../stats';
import type { ProgramDay } from '../types';
import { reduceWorkout } from '../workout';
import { counterIds, item, session } from './helpers';

const META: Record<string, ExerciseMeta> = {
  bench: { id: 'bench', primaryMuscles: ['pectoralis_major'], secondaryMuscles: ['triceps_brachii', 'anterior_deltoid'], equipment: ['barbell', 'flat_bench'], isUnilateral: false, forceType: 'push', bodyPart: 'chest', tracking: 'reps' },
  ohp: { id: 'ohp', primaryMuscles: ['anterior_deltoid'], secondaryMuscles: ['triceps_brachii'], equipment: ['barbell'], isUnilateral: false, forceType: 'push', bodyPart: 'shoulders', tracking: 'reps' },
  row: { id: 'row', primaryMuscles: ['latissimus_dorsi'], secondaryMuscles: ['biceps_brachii'], equipment: ['dumbbell'], isUnilateral: true, forceType: 'pull', bodyPart: 'back', tracking: 'reps' },
  squat: { id: 'squat', primaryMuscles: ['quadriceps'], secondaryMuscles: ['gluteus_maximus'], equipment: ['barbell'], isUnilateral: false, forceType: 'push', bodyPart: 'upper_legs', tracking: 'reps' },
};
const lookup = (id: string) => META[id];

const day = (id: string, ex: [string, number][]): ProgramDay => ({
  id,
  position: 0,
  name: id,
  notes: '',
  exercises: ex.map(([e, sets], i) => ({ id: `${id}-${i}`, exerciseId: e, position: i, notes: '', config: defaultSetConfiguration({ setCount: sets, startReps: 5, startLoad: 50 }) })),
});

describe('program analysis', () => {
  it('counts muscles with primary 1 / secondary 0.5 and lists equipment', () => {
    const a = analyzeProgram([day('A', [['bench', 4], ['row', 4]])], lookup);
    expect(a.weeklyMuscleSets.pectoralis_major).toBe(4);
    expect(a.weeklyMuscleSets.triceps_brachii).toBe(2);
    expect(a.equipment).toEqual(['barbell', 'dumbbell', 'flat_bench']);
    expect(a.days[0].setCount).toBe(8);
    expect(a.days[0].volume).toBe(2 * (5 + 6 + 7 + 8) * 50); // 2 exercises × 26 reps × 50 kg
    expect(a.days[0].estimatedSeconds).toBeGreaterThan(0);
  });
  it('detects push/pull imbalance without blocking anything', () => {
    const a = analyzeProgram([day('A', [['bench', 5], ['ohp', 5], ['row', 2]])], lookup);
    expect(a.imbalances.map((i) => i.key)).toContain('push_pull');
  });
  it('detects quad dominance', () => {
    const a = analyzeProgram([day('L', [['squat', 8]])], lookup);
    expect(a.imbalances.map((i) => i.key)).toContain('quad_posterior');
  });
});

describe('statistics', () => {
  it('aggregates weekly series, muscle workload and exercise evolution', () => {
    const ids = counterIds('q');
    const mk = (t: number, load: number) => {
      let s = session([item('bench', { setCount: 2, startReps: 5, repIncrement: 1, startLoad: load })], { now: t, newId: ids, loadStep: 2.5 });
      for (const st of s.exercises[0].sets) s = reduceWorkout(s, { type: 'completeSet', setId: st.id }, { now: t + 60_000, newId: ids, loadStep: 2.5 });
      return reduceWorkout(s, { type: 'finish' }, { now: t + 120_000, newId: ids, loadStep: 2.5 });
    };
    const monday = startOfWeek(new Date(2026, 10, 2, 12).getTime());
    const s1 = mk(monday + 3600_000, 50);
    const s2 = mk(monday + 8 * 86400_000, 52.5);
    const series = weeklySeries([s1, s2], monday, monday + 13 * 86400_000);
    expect(series).toHaveLength(2);
    expect(series[0].sessions).toBe(1);
    expect(series[0].volume).toBe(50 * 11);
    expect(muscleWorkload([s1, s2], lookup).pectoralis_major).toBe(4);
    const ex = exerciseSeries([s2, s1], 'bench');
    expect(ex.map((p) => p.topLoad)).toEqual([50, 52.5]);
    expect(ex[1].e1rm).toBe(63); // 52.5 × (1 + 6/30)
  });
});
