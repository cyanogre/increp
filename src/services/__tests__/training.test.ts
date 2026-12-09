import { describe, expect, it } from 'vitest';
import { scalePrefill } from '../training';

describe('scalePrefill', () => {
  it('keeps loads when percentages match', () => {
    const loads = [40, 42.5, null];
    expect(scalePrefill(loads, 100, 100, 2.5)).toBe(loads);
  });

  it('applies the current week percentage and rounds to the load step', () => {
    expect(scalePrefill([100, 102.5, null], 100, 90, 2.5)).toEqual([90, 92.5, null]);
  });

  it('undoes the percentage of the week the loads come from', () => {
    // Lifted during a 90 % deload week; next base week returns to 100 %.
    expect(scalePrefill([90, 92.5], 90, 100, 2.5)).toEqual([100, 102.5]);
  });

  it('never touches bodyweight (null/0) sets', () => {
    expect(scalePrefill([0, null], 100, 90, 2.5)).toEqual([0, null]);
  });
});
