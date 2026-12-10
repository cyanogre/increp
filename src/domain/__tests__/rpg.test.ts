import { describe, expect, it } from 'vitest';
import type { ExerciseMeta } from '../analysis';
import { buildCharacter, characterDelta, dayStamps, levelFor, levelStartXp, sessionXp, XP } from '../rpg';
import type { WorkoutSession } from '../types';
import { currentSet, reduceWorkout } from '../workout';
import { counterIds, item, session } from './helpers';

const ids = counterIds('r');
const meta: Record<string, ExerciseMeta> = {
  bench: { id: 'bench', primaryMuscles: ['pectoralis_major'], secondaryMuscles: ['triceps_brachii'], equipment: [], isUnilateral: false, forceType: 'push', bodyPart: 'chest', tracking: 'reps' },
  row: { id: 'row', primaryMuscles: ['latissimus_dorsi'], secondaryMuscles: [], equipment: [], isUnilateral: false, forceType: 'pull', bodyPart: 'back', tracking: 'reps' },
};
const lookup = (id: string) => meta[id];

/** A completed session; `reps` overrides the reps of every set (fewer → partial). */
function done(start: number, reps?: number, circuit = false): WorkoutSession {
  let s = session(
    [
      item('bench', { startReps: 3, setCount: 3 }, circuit ? { circuit: 'c1' } : {}),
      item('row', { startReps: 3, setCount: 3 }, circuit ? { circuit: 'c1' } : {}),
    ],
    { now: start, newId: ids, loadStep: 2.5 },
  );
  for (let i = 0; i < 6; i++) s = reduceWorkout(s, { type: 'completeSet', setId: currentSet(s)!.id, reps }, { now: start + i, newId: ids, loadStep: 2.5 });
  return reduceWorkout(s, { type: 'finish' }, { now: start + 100, newId: ids, loadStep: 2.5 });
}

describe('xp', () => {
  it('rewards finishing, sets, full ladders, circuits and records', () => {
    expect(sessionXp(done(0)).total).toBe(XP.session + 6 * XP.setDone + 2 * XP.ladder);
    expect(sessionXp(done(0, undefined, true)).circuits).toBe(XP.circuit);
    expect(sessionXp(done(0), 2).records).toBe(2 * XP.record);
    // Fewer reps than planned: partial sets, no full ladder.
    expect(sessionXp(done(0, 1)).total).toBe(XP.session + 6 * XP.setPartial);
  });
});

describe('levels', () => {
  it('starts at 10th kyū, white belt, and reaches dan at level 11', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, belt: 'white', rank: { kind: 'kyu', n: 10 } });
    expect(levelFor(levelStartXp(2))).toMatchObject({ level: 2, into: 0 });
    expect(levelFor(levelStartXp(2) - 1).level).toBe(1);
    expect(levelFor(levelStartXp(11))).toMatchObject({ level: 11, belt: 'black', rank: { kind: 'dan', n: 1 } });
  });
});

describe('character', () => {
  it('is derived from sessions, never loses anything for rest days', () => {
    const week = 7 * 24 * 3600 * 1000;
    const base = Date.UTC(2026, 0, 5);
    const a = buildCharacter([done(base)], lookup);
    const b = buildCharacter([done(base), done(base + 10 * week)], lookup);
    expect(b.xp).toBe(2 * a.xp);
    expect(b.totals.weeks).toBe(2);
    expect(a.stamps.first_session).toBeDefined();
    expect(a.stamps.first_ladder).toBeDefined();
    expect(a.stamps.first_circuit).toBeUndefined();
    const push = b.attributes.find((x) => x.key === 'push')!;
    const pull = b.attributes.find((x) => x.key === 'pull')!;
    expect(push.points).toBe(6);
    expect(pull.points).toBe(6);
    expect(b.attributes.find((x) => x.key === 'arms')!.points).toBe(3); // triceps as secondary
  });
  it('reports what a session changed', () => {
    const before = buildCharacter([], lookup);
    const after = buildCharacter([done(1000, undefined, true)], lookup, () => 1);
    const d = characterDelta(before, after);
    expect(d.xp).toBe(after.xp);
    expect(d.levelUp).toBe(true);
    expect(d.stamps).toEqual(expect.arrayContaining(['first_session', 'first_ladder', 'first_circuit', 'first_record']));
  });
  it('stamps each trained day, records and circuits outrank a plain tick', () => {
    const day = Date.UTC(2026, 2, 3, 10);
    const a = done(day);
    const b = done(day + 3600_000, undefined, true);
    const c = done(day + 86400_000);
    const m = dayStamps([a, b, c], (id) => (id === c.id ? 1 : 0));
    expect([...m.values()]).toEqual(['loop', 'star']);
  });
});
