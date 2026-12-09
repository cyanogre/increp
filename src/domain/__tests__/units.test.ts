import { describe, expect, it } from 'vitest';
import { displayWeightValue, estimateOneRepMax, floorToStep, fromDisplayWeight, lbToKg, roundToStep } from '../units';

describe('units and rounding', () => {
  it('rounds to plate steps exactly', () => {
    expect(roundToStep(62.4, 2.5)).toBe(62.5);
    expect(roundToStep(61.2, 2.5)).toBe(60);
    expect(roundToStep(0.1 + 0.2, 0.1)).toBe(0.3);
    expect(roundToStep(13.3, 1.25)).toBe(13.75);
    expect(floorToStep(72.4, 2.5)).toBe(70);
  });
  it('round-trips pounds without visible drift', () => {
    for (const lb of [45, 100, 135, 225, 2.5, 0.5, 315]) {
      const kg = fromDisplayWeight(lb, 'lb');
      expect(displayWeightValue(kg, 'lb')).toBe(lb);
    }
    expect(lbToKg(100)).toBe(45.3592);
  });
  it('kg display rounds to 2 decimals', () => {
    expect(displayWeightValue(62.499999, 'kg')).toBe(62.5);
  });
  it('estimates 1RM only in a sensible rep range', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(100, 5)).toBe(116.67);
    expect(estimateOneRepMax(100, 15)).toBeNull();
    expect(estimateOneRepMax(0, 5)).toBeNull();
  });
});
