import { describe, expect, it } from 'vitest';
import { ageFrom, bmi, bmiBand, metCorrection, relativeToBodyWeight, restingKcalPerDay, sessionKcal, type BodyProfile } from '../body';

const NOW = new Date('2026-12-09T12:00:00Z');
const man: BodyProfile = { sex: 'male', heightCm: 180, weightKg: 80, birthYear: 1996 };
const woman: BodyProfile = { sex: 'female', heightCm: 165, weightKg: 60, birthYear: 1996 };

describe('body profile', () => {
  it('computes age only for plausible birth years', () => {
    expect(ageFrom(1996, NOW)).toBe(30);
    expect(ageFrom(2024, NOW)).toBeNull();
    expect(ageFrom(null, NOW)).toBeNull();
  });

  it('BMI and WHO bands', () => {
    expect(bmi(80, 180)).toBeCloseTo(24.69, 2);
    expect(bmi(null, 180)).toBeNull();
    expect(bmiBand(17)).toBe('under');
    expect(bmiBand(24.9)).toBe('normal');
    expect(bmiBand(25)).toBe('over');
    expect(bmiBand(31)).toBe('obese');
  });

  it('Mifflin-St Jeor resting rate differs by sex', () => {
    expect(restingKcalPerDay(man, NOW)).toBeCloseTo(1780, 0); // 800 + 1125 - 150 + 5
    expect(restingKcalPerDay(woman, NOW)).toBeCloseTo(1320.25, 2); // 600 + 1031.25 - 150 - 161
    expect(restingKcalPerDay({ ...man, sex: null }, NOW)).toBeNull();
  });

  it('corrected MET is below 1 for typical adults and 1 when data is missing', () => {
    const k = metCorrection(man, NOW);
    expect(k).toBeGreaterThan(0.9);
    expect(k).toBeLessThan(1.3);
    expect(metCorrection({ ...man, birthYear: null }, NOW)).toBe(1);
  });

  it('session kcal uses set-weighted MET, body weight and duration', () => {
    const input = { exercises: [{ met: 5, doneSets: 3 }, { met: null, doneSets: 1 }, { met: 9, doneSets: 0 }], activeSeconds: 3600 };
    const plain = sessionKcal(input, { sex: null, heightCm: null, weightKg: 80, birthYear: null }, NOW)!;
    expect(plain).toBeCloseTo(((5 * 3 + 3.5) / 4) * 80, 5); // 370
    const corrected = sessionKcal(input, man, NOW)!;
    expect(corrected).toBeCloseTo(plain * metCorrection(man, NOW), 5);
    expect(sessionKcal(input, { ...man, weightKg: null }, NOW)).toBeNull();
    expect(sessionKcal({ exercises: [{ met: 5, doneSets: 0 }], activeSeconds: 600 }, man, NOW)).toBeNull();
  });

  it('relative strength', () => {
    expect(relativeToBodyWeight(120, 80)).toBe(1.5);
    expect(relativeToBodyWeight(null, 80)).toBeNull();
  });
});
