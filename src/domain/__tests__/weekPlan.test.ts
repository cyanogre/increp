import { describe, expect, it } from 'vitest';
import { applyWeekModifier, defaultSetConfiguration } from '../ladder';
import { isNeutralWeek, weekOfKind, weekPlanPreset } from '../weekPlan';

describe('week plan presets', () => {
  it('builds plans of the requested length', () => {
    for (const p of ['flat', 'deloadLast', 'blocks'] as const) expect(weekPlanPreset(p, 7)).toHaveLength(7);
    expect(weekPlanPreset('flat', 0)).toEqual([]);
  });

  it('places a single deload at the end', () => {
    const plan = weekPlanPreset('deloadLast', 6).map((w) => w.kind);
    expect(plan).toEqual(['base', 'base', 'base', 'base', 'base', 'deload']);
    // Too short to deload.
    expect(weekPlanPreset('deloadLast', 2).map((w) => w.kind)).toEqual(['base', 'base']);
  });

  it('repeats 4-week blocks', () => {
    expect(weekPlanPreset('blocks', 9).map((w) => w.kind)).toEqual(['base', 'base', 'build', 'deload', 'base', 'base', 'build', 'deload', 'base']);
  });

  it('only base weeks are neutral', () => {
    expect(isNeutralWeek(weekOfKind('base'))).toBe(true);
    for (const k of ['build', 'peak', 'deload'] as const) expect(isNeutralWeek(weekOfKind(k))).toBe(false);
  });

  it('a deload week removes a set and lightens the load without touching the formula', () => {
    const cfg = defaultSetConfiguration({ startReps: 6, repIncrement: 1, setCount: 4, startLoad: 100, targetRir: 2 });
    const d = applyWeekModifier(cfg, weekOfKind('deload'), 2.5);
    expect(d.setCount).toBe(3);
    expect(d.startLoad).toBe(90);
    expect(d.targetRir).toBe(3);
    expect(d.startReps).toBe(6);
    expect(d.repIncrement).toBe(1);
  });
});
