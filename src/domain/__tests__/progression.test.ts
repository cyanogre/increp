import { describe, expect, it } from 'vitest';
import { defaultSetConfiguration } from '../ladder';
import { applyRecommendation, computeMetrics, recommend, type HistoryEntry } from '../progression';
import { sets } from './helpers';

const loaded = defaultSetConfiguration({ startReps: 3, repIncrement: 1, setCount: 5, startLoad: 60, restSeconds: 120, targetRir: 2 });
const bw = defaultSetConfiguration({ startReps: 5, repIncrement: 1, setCount: 4, startLoad: null, targetRir: 2 });

const entry = (s: ReturnType<typeof sets>, extra: Partial<HistoryEntry> = {}): HistoryEntry => ({
  sessionId: 'x',
  date: 0,
  config: loaded,
  sets: s,
  sessionRpe: null,
  ...extra,
});

const full = (load = 60, rir = 2) =>
  sets([3, 4, 5, 6, 7].map((r) => ({ planned: r, actual: r, load, rir, targetRir: 2 })));

describe('progression engine', () => {
  it('without history it keeps the plan', () => {
    expect(recommend(loaded, []).kind).toBe('maintain');
    expect(recommend(loaded, []).reason.key).toBe('no_history');
  });

  it('one successful session → consolidate, not progress yet', () => {
    const r = recommend(loaded, [entry(full())]);
    expect(r.kind).toBe('maintain');
    expect(r.reason.key).toBe('consolidate');
  });

  it('two successful sessions → increase load by the user step, one change only', () => {
    const r = recommend(loaded, [entry(full()), entry(full())]);
    expect(r.kind).toBe('increase_load');
    expect(r.changes).toEqual({ startLoad: 62.5 });
    expect(Object.keys(r.changes)).toHaveLength(1);
  });

  it('clearly easy session (RIR far above target) → progress immediately', () => {
    const r = recommend(loaded, [entry(full(60, 4))]);
    expect(r.kind).toBe('increase_load');
    expect(r.reason.key).toBe('too_easy');
  });

  it('bodyweight progression increases start reps', () => {
    const s = sets([5, 6, 7, 8].map((r) => ({ planned: r, actual: r })));
    const r = recommend(bw, [entry(s, { config: bw }), entry(s, { config: bw })]);
    expect(r.kind).toBe('increase_start_reps');
    expect(r.changes).toEqual({ startReps: 6 });
  });

  it('bodyweight at the rep ceiling suggests an extra set instead of more reps', () => {
    const high = defaultSetConfiguration({ startReps: 16, repIncrement: 3, setCount: 4 });
    const s = sets([16, 19, 22, 25].map((r) => ({ planned: r, actual: r })));
    const r = recommend(high, [entry(s), entry(s)]);
    expect(r.kind).toBe('change_sets');
  });

  it('missing a few reps is NOT a failed session', () => {
    const s = sets([
      { planned: 3, actual: 3, load: 60 },
      { planned: 4, actual: 4, load: 60 },
      { planned: 5, actual: 5, load: 60 },
      { planned: 6, actual: 6, load: 60 },
      { planned: 7, actual: 5, load: 60 },
    ]);
    const r = recommend(loaded, [entry(s)]);
    expect(r.kind).toBe('maintain');
    expect(['close_to_target', 'late_fatigue_rest']).toContain(r.reason.key);
  });

  it('fatigue concentrated in the last sets suggests more rest', () => {
    const s = sets([
      { planned: 3, actual: 3, load: 60 },
      { planned: 4, actual: 4, load: 60 },
      { planned: 5, actual: 5, load: 60 },
      { planned: 6, actual: 4, load: 60 },
      { planned: 7, actual: 4, load: 60 },
    ]);
    const r = recommend(loaded, [entry(s)]);
    expect(r.kind).toBe('increase_rest');
    expect(r.changes).toEqual({ restSeconds: 150 });
  });

  it('two sessions clearly below target → reduce load ~10 %', () => {
    const low = sets([3, 4, 5, 6, 7].map((r) => ({ planned: r, actual: Math.floor(r / 2), load: 60 })));
    const r = recommend({ ...loaded, restSeconds: 200 }, [entry(low), entry(low)]);
    expect(r.kind).toBe('decrease_load');
    expect(r.changes).toEqual({ startLoad: 52.5 });
  });

  it('a single bad day keeps the plan', () => {
    const low = sets([3, 4, 5, 6, 7].map((r) => ({ planned: r, actual: Math.floor(r / 2), load: 60 })));
    const r = recommend({ ...loaded, restSeconds: 200 }, [entry(low), entry(full())]);
    expect(r.kind).toBe('maintain');
    expect(r.reason.key).toBe('single_off_day');
  });

  it('pain is never treated as lack of effort and blocks progression', () => {
    const s = full(60, 4);
    s[2].pain = true;
    const r = recommend(loaded, [entry(s), entry(full())]);
    expect(r.kind).toBe('maintain');
    expect(r.reason.key).toBe('pain_reported');
  });

  it('skipped sets are not failures — too little data to judge', () => {
    const s = sets([
      { planned: 3, actual: 3, load: 60 },
      { planned: 4, actual: 4, load: 60 },
      { planned: 5, actual: null },
      { planned: 6, actual: null },
      { planned: 7, actual: null },
    ]);
    const r = recommend(loaded, [entry(s)]);
    expect(r.reason.key).toBe('incomplete_data');
  });

  it('using less load than planned is not counted as success', () => {
    const s = sets([3, 4, 5, 6, 7].map((r) => ({ planned: r, actual: r, load: 50, plannedLoad: 60 })));
    expect(computeMetrics(entry(s)).loadOnPlan).toBe(false);
    expect(recommend(loaded, [entry(s), entry(s)]).kind).not.toBe('increase_load');
  });

  it('applying a set count change drops stale overrides', () => {
    const c = { ...loaded, overrides: { '4': { reps: 10 } } };
    expect(applyRecommendation(c, { setCount: 4 }).overrides).toEqual({});
  });
});
