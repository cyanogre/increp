import { describe, expect, it } from 'vitest';
import { EMPTY_FILTERS, activeFilterCount, findAlternatives, findVariants, matchesFilters, planEquipmentSwaps, type FilterContext } from '../libraryFilter';
import { MACHINE_EQUIPMENT, NO_MACHINE_EQUIPMENT, usesMachine } from '../taxonomy';
import type { Exercise } from '../types';

function ex(id: string, p: Partial<Exercise> = {}): Exercise {
  return {
    id,
    source: 'repdb',
    sourceId: id,
    sourceVersion: 'v1',
    category: 'strength',
    forceType: 'push',
    mechanic: 'compound',
    difficulty: 'beginner',
    bodyPart: 'chest',
    primaryMuscles: ['pectoralis_major'],
    secondaryMuscles: ['triceps_brachii'],
    equipment: ['barbell', 'flat_bench'],
    tags: [],
    goals: [],
    variationGroup: null,
    isUnilateral: false,
    isBodyweight: false,
    met: null,
    tracking: 'reps',
    images: {},
    texts: { es: { name: id, aliases: [], description: null, instructions: [], tips: [] } },
    basedOn: null,
    deprecated: false,
    createdAt: 0,
    updatedAt: 0,
    ...p,
  };
}

const ctx = (p: Partial<FilterContext> = {}): FilterContext => ({
  favorites: new Set(),
  exclusions: new Set(),
  available: new Set(['barbell', 'flat_bench', 'dumbbell']),
  ...p,
});

const bench = ex('bench', { variationGroup: 'bench-press' });
const dbBench = ex('db-bench', { equipment: ['dumbbell', 'flat_bench'], variationGroup: 'bench-press' });
const pushUp = ex('push-up', { equipment: [], isBodyweight: true });
const fly = ex('cable-fly', { equipment: ['cable'], mechanic: 'isolation' });
const row = ex('row', { forceType: 'pull', bodyPart: 'back', primaryMuscles: ['latissimus_dorsi'], secondaryMuscles: ['biceps_brachii'] });
const custom = ex('custom:1', { source: 'custom', difficulty: null });
const all = [bench, dbBench, pushUp, fly, row, custom];

describe('library filters', () => {
  it('ANDs across dimensions and ORs within one', () => {
    const f = { ...EMPTY_FILTERS, groups: ['chest' as const], equipment: ['dumbbell', 'cable'] };
    expect(all.filter((e) => matchesFilters(e, f, ctx())).map((e) => e.id)).toEqual(['db-bench', 'cable-fly']);
  });
  it('secondary muscles only count when requested', () => {
    const f = { ...EMPTY_FILTERS, muscles: ['biceps_brachii'] };
    expect(all.filter((e) => matchesFilters(e, f, ctx()))).toHaveLength(0);
    expect(all.filter((e) => matchesFilters(e, { ...f, includeSecondary: true }, ctx())).map((e) => e.id)).toEqual(['row']);
  });
  it('compatible-only, bodyweight-only, favorites and exclusions', () => {
    const c = ctx({ favorites: new Set(['push-up', 'row']), exclusions: new Set(['row']) });
    expect(all.filter((e) => matchesFilters(e, { ...EMPTY_FILTERS, compatibleOnly: true }, c)).map((e) => e.id)).not.toContain('cable-fly');
    expect(all.filter((e) => matchesFilters(e, { ...EMPTY_FILTERS, bodyweightOnly: true }, c)).map((e) => e.id)).toEqual(['push-up']);
    expect(all.filter((e) => matchesFilters(e, { ...EMPTY_FILTERS, favorites: true }, c)).map((e) => e.id)).toEqual(['push-up']);
    expect(all.filter((e) => matchesFilters(e, { ...EMPTY_FILTERS, favorites: true, showExcluded: true }, c)).map((e) => e.id)).toEqual(['push-up', 'row']);
  });
  it('unknown metadata never matches a specific value (no invented data)', () => {
    expect(matchesFilters(custom, { ...EMPTY_FILTERS, difficulty: ['beginner'] }, ctx())).toBe(false);
    expect(matchesFilters(custom, { ...EMPTY_FILTERS, source: ['custom'] }, ctx())).toBe(true);
  });
  it('counts active filters', () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...EMPTY_FILTERS, muscles: ['a', 'b'], bodyweightOnly: true })).toBe(3);
  });
  it('deprecated exercises are hidden', () => {
    expect(matchesFilters(ex('old', { deprecated: true }), EMPTY_FILTERS, ctx())).toBe(false);
  });
});

describe('alternatives and variants', () => {
  it('ranks by shared primary muscles and respects equipment and exclusions', () => {
    const alts = findAlternatives(bench, all, ctx({ exclusions: new Set(['custom:1']) }));
    expect(alts.map((e) => e.id)).toEqual(['db-bench', 'push-up']);
  });
  it('returns nothing without primary muscles', () => {
    expect(findAlternatives(ex('x', { primaryMuscles: [] }), all, ctx())).toEqual([]);
  });
  it('variants share the variation group', () => {
    expect(findVariants(bench, all).map((e) => e.id)).toEqual(['db-bench']);
  });
});

describe('doing without machines', () => {
  it('classifies machines, cables and cardio machines, not free weights or a bicycle', () => {
    expect(usesMachine(['cable'])).toBe(true);
    expect(usesMachine(['smith_machine'])).toBe(true);
    expect(usesMachine(['treadmill'])).toBe(true);
    expect(usesMachine(['barbell', 'flat_bench'])).toBe(false);
    expect(MACHINE_EQUIPMENT.has('bicycle')).toBe(false);
    expect(NO_MACHINE_EQUIPMENT).toContain('dumbbell');
    expect(NO_MACHINE_EQUIPMENT).not.toContain('leg_press');
  });
  it('the no-machines filter hides machine exercises', () => {
    const f = { ...EMPTY_FILTERS, noMachines: true };
    expect(all.filter((e) => matchesFilters(e, f, ctx())).map((e) => e.id)).not.toContain('cable-fly');
    expect(all.filter((e) => matchesFilters(e, f, ctx())).map((e) => e.id)).toContain('bench');
  });
  it('proposes compatible swaps with the same tracking and no duplicates in a day', () => {
    const plank = ex('plank-machine', { equipment: ['ab_crunch_machine'], tracking: 'time', primaryMuscles: ['rectus_abdominis'] });
    const byId = new Map(all.concat(plank).map((e) => [e.id, e]));
    const days = [{ exercises: [{ exerciseId: 'cable-fly' }, { exerciseId: 'bench' }, { exerciseId: 'plank-machine' }] }];
    const swaps = planEquipmentSwaps(days, byId, all.concat(plank), ctx());
    expect(swaps).toEqual([
      { day: 0, slot: 0, fromId: 'cable-fly', toId: 'db-bench' },
      { day: 0, slot: 2, fromId: 'plank-machine', toId: null },
    ]);
  });
  it('prefers replacements that are not harder than the original', () => {
    const press = ex('machine-press', { equipment: ['chest_press_machine'], difficulty: 'beginner' });
    const hard = ex('hard-press', { equipment: ['barbell'], difficulty: 'advanced', variationGroup: null, forceType: 'push', mechanic: 'compound' });
    const easy = ex('easy-press', { equipment: ['dumbbell'], difficulty: 'beginner', mechanic: 'isolation', forceType: null });
    const pool = [press, hard, easy];
    const swaps = planEquipmentSwaps([{ exercises: [{ exerciseId: 'machine-press' }] }], new Map(pool.map((e) => [e.id, e])), pool, ctx());
    expect(swaps[0].toId).toBe('easy-press');
  });
});
