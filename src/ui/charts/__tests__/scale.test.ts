import { describe, expect, it } from 'vitest';
import { compactNumber, linear, nearestIndex, niceTicks } from '../scale';

describe('chart scales', () => {
  it('produces clean ticks that cover the data', () => {
    expect(niceTicks(0, 87, 3)).toEqual([0, 50, 100]);
    expect(niceTicks(0, 4200, 4)).toEqual([0, 2000, 4000, 6000]);
    const t = niceTicks(57.5, 72.5, 3);
    expect(t[0]).toBeLessThanOrEqual(57.5);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(72.5);
    expect(t).toEqual([55, 60, 65, 70, 75]);
  });

  it('handles flat and empty ranges', () => {
    expect(niceTicks(0, 0)).toEqual([0, 1]);
    const flat = niceTicks(60, 60);
    expect(flat[0]).toBeLessThan(60);
    expect(flat[flat.length - 1]).toBeGreaterThan(60);
    expect(niceTicks(Number.NaN, 3)).toEqual([0]);
  });

  it('maps linearly and finds the nearest point', () => {
    const x = linear(0, 10, 0, 100);
    expect(x(5)).toBe(50);
    expect(nearestIndex([0, 30, 60, 90], 44)).toBe(1);
    expect(nearestIndex([], 4)).toBe(-1);
  });

  it('compacts large numbers', () => {
    expect(compactNumber(950, 'en-GB')).toBe('950');
    expect(compactNumber(1250, 'es-ES')).toBe('1,3K');
    expect(compactNumber(12500, 'en-GB')).toBe('13K');
    expect(compactNumber(2.5, 'en-GB')).toBe('2.5');
  });
});
