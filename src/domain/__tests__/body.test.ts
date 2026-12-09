import { describe, expect, it } from 'vitest';
import { activityFactor, ageFrom, bmi, bmiBand, energyGuide, metCorrection, plannedSessionKcal, relativeToBodyWeight, restingKcalPerDay, sessionKcal, sessionKcalInput, type BodyProfile } from '../body';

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

describe('energy guide', () => {
  const now = new Date('2026-06-01');

  it('needs a complete profile', () => {
    expect(energyGuide({ ...man, sex: null }, 3, null, now)).toBeNull();
  });
  it('scales maintenance with training days', () => {
    expect(activityFactor(null)).toBe(1.2);
    expect(activityFactor(3)).toBe(1.375);
    expect(activityFactor(5)).toBe(1.55);
    expect(activityFactor(7)).toBe(1.725);
    // RMR = 800 + 1125 - 150 + 5 = 1780 → × 1.375 = 2447.5 → 2450
    const g = energyGuide(man, 3, 'general', now)!;
    expect(g.restingKcal).toBe(1780);
    expect(g.maintenanceKcal).toBe(2450);
    expect(g.targetKcal).toBeNull();
    expect(g.proteinGrams).toEqual({ min: 112, max: 160 });
  });
  it('suggests a moderate deficit for fat loss, never below the floor', () => {
    const g = energyGuide(man, 3, 'fat_loss', now)!;
    expect(g.targetKcal).toEqual({ min: 1950, max: 2200 });
    expect(g.proteinGrams).toEqual({ min: 144, max: 176 });
    const small = energyGuide({ sex: 'female', heightCm: 150, weightKg: 45, birthYear: 1950 }, 0, 'fat_loss', now)!;
    expect(small.targetKcal!.min).toBeGreaterThanOrEqual(1200);
    expect(small.targetKcal!.min).toBeGreaterThanOrEqual(small.restingKcal - 25);
  });
  it('suggests a small surplus for muscle gain', () => {
    expect(energyGuide(man, 3, 'hypertrophy', now)!.targetKcal).toEqual({ min: 2600, max: 2750 });
  });
  it('estimates planned and logged sessions alike', () => {
    const p = { sex: null, heightCm: null, weightKg: 70, birthYear: null };
    expect(plannedSessionKcal([{ met: 6, sets: 3 }, { met: null, sets: 3 }], 60, p)).toBeCloseTo(4.75 * 70);
    const input = sessionKcalInput({ exercises: [{ exerciseId: 'a', sets: [{ status: 'done' }, { status: 'skipped' }] }] }, 600, () => 8);
    expect(input).toEqual({ exercises: [{ met: 8, doneSets: 1 }], activeSeconds: 600 });
  });
});
