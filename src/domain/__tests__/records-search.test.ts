import { describe, expect, it } from 'vitest';
import { evaluateRecords, sessionExerciseRecords } from '../records';
import { buildSearchIndex, damerauLevenshtein, normalizeText, search } from '../search';
import { sets } from './helpers';

describe('personal records', () => {
  const e = {
    exerciseId: 'bench',
    config: { tracking: 'reps' as const },
    sets: sets([
      { planned: 3, actual: 3, load: 80 },
      { planned: 4, actual: 4, load: 77.5 },
      { planned: 5, actual: 5, load: 75 },
      { planned: 6, actual: null },
    ]),
  };
  it('computes best values per type', () => {
    const recs = Object.fromEntries(sessionExerciseRecords(e, 's1', 10).map((r) => [r.type, r]));
    expect(recs.max_load.value).toBe(80);
    expect(recs.e1rm.value).toBe(88); // max(80×1.1, 77.5×1.133, 75×1.167)
    expect(recs.e1rm.estimated).toBe(true);
    expect(recs.best_set_volume.value).toBe(375);
    expect(recs.session_volume.value).toBe(240 + 310 + 375);
  });
  it('first values are baselines, only beating them is an improvement', () => {
    const c = sessionExerciseRecords(e, 's1', 10);
    expect(evaluateRecords(c, {}).every((r) => !r.improved)).toBe(true);
    const ev = evaluateRecords(c, { max_load: 77.5, e1rm: 90 });
    expect(ev.find((r) => r.candidate.type === 'max_load')?.improved).toBe(true);
    expect(ev.find((r) => r.candidate.type === 'e1rm')).toBeUndefined();
  });
  it('bodyweight sets produce max reps; time sets max duration', () => {
    const bw = sessionExerciseRecords({ exerciseId: 'pu', config: { tracking: 'reps' }, sets: sets([{ planned: 5, actual: 7 }]) }, 's', 0);
    expect(bw.map((r) => r.type)).toEqual(['max_reps']);
    const t = sessionExerciseRecords({ exerciseId: 'pl', config: { tracking: 'time' }, sets: sets([{ planned: 30, actual: 45 }]) }, 's', 0);
    expect(t[0]).toMatchObject({ type: 'max_duration', value: 45 });
  });
});

describe('fuzzy search', () => {
  const index = buildSearchIndex([
    { id: 'bench', primary: ['Press de banca', 'Barbell Bench Press'], secondary: ['pectoral mayor', 'barra'] },
    { id: 'db-bench', primary: ['Press de banca con mancuernas', 'Dumbbell Bench Press'], secondary: ['pectoral mayor', 'mancuerna'] },
    { id: 'curl', primary: ['Curl de bíceps con mancuernas', 'Dumbbell Biceps Curl'], secondary: ['bíceps braquial', 'mancuerna'] },
    { id: 'squat', primary: ['Sentadilla', 'Squat'], secondary: ['cuádriceps', 'barra'] },
  ]);
  it('normalizes accents and case', () => {
    expect(normalizeText('Cuádriceps  BÍCEPS')).toBe('cuadriceps biceps');
  });
  it('finds exact and prefix matches first', () => {
    expect(search(index, 'press banca')[0].id).toBe('bench');
    expect(search(index, 'sent')[0].id).toBe('squat');
  });
  it('tolerates typos', () => {
    expect(search(index, 'sentadila')[0]?.id).toBe('squat');
    expect(search(index, 'biseps')[0]?.id).toBe('curl');
    expect(search(index, 'benchpress').length).toBe(0); // glued words are not split
    expect(search(index, 'bench pres')[0]?.id).toBe('bench');
  });
  it('combines names with muscles and equipment', () => {
    const ids = search(index, 'pectoral mancuerna').map((h) => h.id);
    expect(ids[0]).toBe('db-bench');
    expect(ids).not.toContain('curl');
  });
  it('requires every token to match', () => {
    expect(search(index, 'sentadilla mancuerna')).toEqual([]);
  });
  it('distance helper', () => {
    expect(damerauLevenshtein('abcd', 'abdc')).toBe(1);
    expect(damerauLevenshtein('kitten', 'sitting', 3)).toBe(3);
  });
});
