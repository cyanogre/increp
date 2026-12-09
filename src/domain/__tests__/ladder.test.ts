import { describe, expect, it } from 'vitest';
import {
  applyWeekModifier,
  defaultSetConfiguration,
  estimateExerciseSeconds,
  formulaReps,
  generateLadder,
  generateWorkSets,
  sanitizeSetConfiguration,
  setOverride,
  summarizeLadder,
  validateSetConfiguration,
  withSetCount,
} from '../ladder';

const cfg = defaultSetConfiguration;

describe('ascending ladder formula', () => {
  it('bench press 3 → 7', () => {
    const sets = generateWorkSets(cfg({ startReps: 3, repIncrement: 1, setCount: 5 }));
    expect(sets.map((s) => s.reps)).toEqual([3, 4, 5, 6, 7]);
  });
  it('biceps curl 6 → 14 with +2', () => {
    expect(generateWorkSets(cfg({ startReps: 6, repIncrement: 2, setCount: 5 })).map((s) => s.reps)).toEqual([6, 8, 10, 12, 14]);
  });
  it('abs 10 → 22 with +3', () => {
    expect(generateWorkSets(cfg({ startReps: 10, repIncrement: 3, setCount: 5 })).map((s) => s.reps)).toEqual([10, 13, 16, 19, 22]);
  });
  it('squats 5 → 8 and lateral raises 8 → 14', () => {
    expect(generateWorkSets(cfg({ startReps: 5, repIncrement: 1, setCount: 4 })).map((s) => s.reps)).toEqual([5, 6, 7, 8]);
    expect(generateWorkSets(cfg({ startReps: 8, repIncrement: 2, setCount: 4 })).map((s) => s.reps)).toEqual([8, 10, 12, 14]);
  });
  it('formulaReps is 1-based', () => {
    expect(formulaReps({ startReps: 4, repIncrement: 3 }, 1)).toBe(4);
    expect(formulaReps({ startReps: 4, repIncrement: 3 }, 3)).toBe(10);
  });
  it('zero increment keeps reps flat', () => {
    expect(generateWorkSets(cfg({ startReps: 8, repIncrement: 0, setCount: 3 })).map((s) => s.reps)).toEqual([8, 8, 8]);
  });
});

describe('loads', () => {
  it('applies load increments and reductions', () => {
    const up = generateWorkSets(cfg({ startReps: 3, setCount: 3, startLoad: 60, loadIncrement: 2.5 }));
    expect(up.map((s) => s.load)).toEqual([60, 62.5, 65]);
    const down = generateWorkSets(cfg({ startReps: 3, setCount: 4, startLoad: 80, loadIncrement: -2.5 }));
    expect(down.map((s) => s.load)).toEqual([80, 77.5, 75, 72.5]);
  });
  it('never produces negative loads', () => {
    const sets = generateWorkSets(cfg({ setCount: 4, startLoad: 5, loadIncrement: -2.5 }));
    expect(sets.map((s) => s.load)).toEqual([5, 2.5, 0, 0]);
  });
  it('has no floating point drift', () => {
    const sets = generateWorkSets(cfg({ setCount: 10, startLoad: 0.1, loadIncrement: 0.2 }));
    expect(sets[9].load).toBe(1.9);
  });
  it('null load stays null (bodyweight / decided during workout)', () => {
    expect(generateWorkSets(cfg({ startLoad: null })).every((s) => s.load === null)).toBe(true);
  });
});

describe('overrides', () => {
  it('overrides one set without touching the others', () => {
    const c = setOverride(cfg({ startReps: 3, setCount: 5 }), 2, { reps: 10, load: 40 });
    const sets = generateWorkSets(c);
    expect(sets.map((s) => s.reps)).toEqual([3, 4, 10, 6, 7]);
    expect(sets[2].overridden).toBe(true);
    expect(sets[2].load).toBe(40);
    expect(sets[1].overridden).toBe(false);
  });
  it('clearing an override restores the formula', () => {
    let c = setOverride(cfg({ startReps: 3, setCount: 5 }), 2, { reps: 10 });
    c = setOverride(c, 2, null);
    expect(generateWorkSets(c)[2].reps).toBe(5);
  });
  it('explicit null load override removes load on that set', () => {
    const c = setOverride(cfg({ startLoad: 50, setCount: 3 }), 1, { load: null });
    expect(generateWorkSets(c).map((s) => s.load)).toEqual([50, null, 50]);
  });
  it('reducing set count drops stale overrides', () => {
    let c = setOverride(cfg({ setCount: 5 }), 4, { reps: 20 });
    c = withSetCount(c, 3);
    expect(c.overrides['4']).toBeUndefined();
    c = withSetCount(c, 5);
    expect(generateWorkSets(c)[4].overridden).toBe(false);
  });
});

describe('warm-ups', () => {
  it('derives warm-up loads from the first work set, rounded to the step', () => {
    const c = cfg({ startLoad: 100, warmups: [{ reps: 8, loadPercent: 40 }, { reps: 4, loadPercent: 67 }] });
    const sets = generateLadder(c, 2.5);
    expect(sets.slice(0, 2).map((s) => [s.kind, s.reps, s.load])).toEqual([
      ['warmup', 8, 40],
      ['warmup', 4, 67.5],
    ]);
    expect(sets[2].kind).toBe('work');
  });
  it('warm-ups without work load have no load', () => {
    expect(generateLadder(cfg({ warmups: [{ reps: 10, loadPercent: 50 }] }))[0].load).toBeNull();
  });
});

describe('summary, duration and validation', () => {
  it('summarizes reps and volume', () => {
    const s = summarizeLadder(generateLadder(cfg({ startReps: 3, setCount: 5, startLoad: 100, restSeconds: 120 })));
    expect(s.totalReps).toBe(25);
    expect(s.volume).toBe(2500);
    expect(s.totalRestSeconds).toBe(4 * 120);
  });
  it('volume is null without loads', () => {
    expect(summarizeLadder(generateLadder(cfg())).volume).toBeNull();
  });
  it('unilateral exercises take longer', () => {
    const c = cfg({ startReps: 8, setCount: 3, restSeconds: 60 });
    expect(estimateExerciseSeconds(c, 2.5, true)).toBeGreaterThan(estimateExerciseSeconds(c, 2.5, false));
  });
  it('rejects negative and invalid values', () => {
    expect(validateSetConfiguration(cfg({ startReps: 0 })).some((i) => i.code === 'start_reps_range')).toBe(true);
    expect(validateSetConfiguration(cfg({ setCount: 0 })).some((i) => i.code === 'set_count_range')).toBe(true);
    expect(validateSetConfiguration(cfg({ startLoad: -5 })).some((i) => i.code === 'load_range')).toBe(true);
    expect(validateSetConfiguration(cfg({ restSeconds: -1 })).some((i) => i.code === 'rest_range')).toBe(true);
    expect(validateSetConfiguration(cfg({ startReps: Number.NaN })).some((i) => i.code === 'not_a_number')).toBe(true);
    expect(validateSetConfiguration(cfg({ startReps: 2.5 })).some((i) => i.code === 'start_reps_range')).toBe(true);
  });
  it('flags descending ladders that reach zero reps', () => {
    const issues = validateSetConfiguration(cfg({ startReps: 3, repIncrement: -2, setCount: 3 }));
    expect(issues.some((i) => i.code === 'non_positive_reps')).toBe(true);
  });
  it('warns when a load reduction would go below zero', () => {
    const issues = validateSetConfiguration(cfg({ startLoad: 5, loadIncrement: -5, setCount: 3 }));
    expect(issues).toEqual([expect.objectContaining({ code: 'negative_load', severity: 'warning' })]);
  });
  it('accepts a valid configuration', () => {
    expect(validateSetConfiguration(cfg({ startReps: 6, repIncrement: 2, setCount: 5, startLoad: 12.5 }))).toEqual([]);
  });
});

describe('sanitize', () => {
  it('coerces garbage into a valid configuration', () => {
    const c = sanitizeSetConfiguration({
      startReps: -3,
      setCount: 99,
      restSeconds: Number.NaN as unknown as number,
      startLoad: -20,
      overrides: { '0': { reps: -5 }, '50': { reps: 3 }, x: { reps: 2 } } as never,
    });
    expect(validateSetConfiguration(c).filter((i) => i.severity === 'error')).toEqual([]);
    expect(c.startReps).toBe(1);
    expect(c.setCount).toBe(20);
    expect(c.startLoad).toBe(0);
    expect(Object.keys(c.overrides)).toEqual(['0']);
    expect(c.overrides['0'].reps).toBe(1);
  });
  it('repairs descending ladders that would hit zero', () => {
    const c = sanitizeSetConfiguration({ startReps: 3, repIncrement: -3, setCount: 4 });
    expect(generateWorkSets(c).every((s) => s.reps >= 1)).toBe(true);
  });
});

describe('week modifiers (program-level progression)', () => {
  it('applies reps, sets, load and RIR deltas', () => {
    const base = cfg({ startReps: 5, setCount: 4, startLoad: 100, targetRir: 2 });
    const deload = applyWeekModifier(base, { kind: 'deload', repsDelta: 0, setsDelta: -1, loadPercent: 90, rirDelta: 1 });
    expect(deload.setCount).toBe(3);
    expect(deload.startLoad).toBe(90);
    expect(deload.targetRir).toBe(3);
    const build = applyWeekModifier(base, { kind: 'build', repsDelta: 1, setsDelta: 0, loadPercent: 100, rirDelta: 0 });
    expect(build.startReps).toBe(6);
    expect(build.startLoad).toBe(100);
  });
  it('never drops below one set or one rep', () => {
    const c = applyWeekModifier(cfg({ startReps: 1, setCount: 1 }), { kind: 'deload', repsDelta: -3, setsDelta: -3, loadPercent: 100, rirDelta: 0 });
    expect(c.setCount).toBe(1);
    expect(c.startReps).toBe(1);
  });
});
