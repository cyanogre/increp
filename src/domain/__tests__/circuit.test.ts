import { describe, expect, it } from 'vitest';
import { getTemplate, templateDays } from '@/content/programs';
import { circuitBlocks, linkWithNext, normalizeCircuits, unlinkFromNext } from '../circuit';
import { circuitRound, currentExercise, currentSet, reduceWorkout } from '../workout';
import { counterIds, item, session } from './helpers';

const ids = counterIds('c');
const at = (now: number) => ({ now, newId: ids, loadStep: 2.5 });
const ladder = (restSeconds: number, setCount = 3) => ({ startReps: 3, repIncrement: 1, setCount, restSeconds });

/** Pull-ups, push-ups and curls: 3 → 4 → 5, 15 s between, 120 s per round. */
function circuit() {
  return session([
    item('pullup', ladder(15), { circuit: 'c1' }),
    item('pushup', ladder(15), { circuit: 'c1' }),
    item('curl', ladder(120), { circuit: 'c1' }),
    item('plank', { ...ladder(60), setCount: 2 }),
  ]);
}

function doCurrent(s: ReturnType<typeof circuit>, now: number) {
  const set = currentSet(s)!;
  return reduceWorkout(s, { type: 'completeSet', setId: set.id }, at(now));
}

describe('circuit ladders', () => {
  it('goes round the circuit, one rung at a time: A₁ B₁ C₁ A₂ B₂ C₂ …', () => {
    let s = circuit();
    const order: string[] = [];
    for (let i = 0; i < 9; i++) {
      order.push(`${currentExercise(s)!.exerciseId}${currentSet(s)!.planned.reps}`);
      s = doCurrent(s, 1000 * (i + 1));
    }
    expect(order).toEqual(['pullup3', 'pushup3', 'curl3', 'pullup4', 'pushup4', 'curl4', 'pullup5', 'pushup5', 'curl5']);
    // Then the next block outside the circuit.
    expect(currentExercise(s)!.exerciseId).toBe('plank');
  });

  it('rests briefly between exercises and longer between rounds', () => {
    let s = circuit();
    s = doCurrent(s, 1_000);
    expect(s.rest!.endsAt - s.rest!.startedAt).toBe(15_000);
    s = doCurrent(s, 2_000);
    expect(s.rest!.endsAt - s.rest!.startedAt).toBe(15_000);
    s = doCurrent(s, 3_000);
    expect(s.rest!.endsAt - s.rest!.startedAt).toBe(120_000);
  });

  it('uses the round rest when a shorter member wraps the round early', () => {
    let s = session([
      item('a', ladder(15, 4), { circuit: 'x' }),
      item('b', ladder(15, 3), { circuit: 'x' }),
      item('c', ladder(90, 2), { circuit: 'x' }),
    ]);
    for (let i = 0; i < 6; i++) s = doCurrent(s, 1000 * (i + 1)); // two full rounds
    s = doCurrent(s, 10_000); // a₃
    expect(currentExercise(s)!.exerciseId).toBe('b');
    s = doCurrent(s, 11_000); // b₃ closes round 3 (c has no 3rd set)
    expect(s.rest!.endsAt - s.rest!.startedAt).toBe(90_000);
    expect(currentSet(s)!.planned.reps).toBe(6); // a₄
  });

  it('reports the round', () => {
    let s = circuit();
    expect(circuitRound(s, 0)).toEqual({ round: 1, rounds: 3, size: 3, position: 1 });
    for (let i = 0; i < 3; i++) s = doCurrent(s, 1000 * (i + 1));
    expect(circuitRound(s, 0)?.round).toBe(2);
    expect(circuitRound(s, 3)).toBeNull();
  });

  it('linking and unlinking keeps circuits consecutive with canonical keys', () => {
    const items = [{ circuit: null }, { circuit: null }, { circuit: null }, { circuit: null }];
    let a = linkWithNext(items, 0);
    a = linkWithNext(a, 1);
    expect(a.map((x) => x.circuit)).toEqual(['c1', 'c1', 'c1', null]);
    a = unlinkFromNext(a, 0);
    expect(a.map((x) => x.circuit)).toEqual([null, 'c1', 'c1', null]);
    expect(normalizeCircuits([{ circuit: 'z' }, { circuit: null }, { circuit: 'z' }]).map((x) => x.circuit)).toEqual([null, null, null]);
    expect(circuitBlocks(a).map((b) => b.indices)).toEqual([[0], [1, 2], [3]]);
  });

  it('official circuit templates become circuits in the user program', () => {
    const days = templateDays(getTemplate('escalera-enganchada')!, 'es').days;
    expect(days[0].exercises.map((e) => e.circuit)).toEqual(['c1', 'c1', 'c1', 'c2', 'c2', 'c2']);
  });
});
