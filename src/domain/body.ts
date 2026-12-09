/**
 * Body profile maths. Everything here is an estimate and the UI labels it so.
 *
 * Calories use the "corrected MET" method (Kozey-Keadle et al., 2011): the
 * standard MET value assumes a resting rate of 3.5 ml O2/kg/min, which
 * overestimates for most people. When sex, age, height and weight are known,
 * the resting rate comes from Mifflin-St Jeor and the MET is scaled to it.
 * Without them, the plain MET formula (1 MET = 1 kcal/kg/h) is used.
 */
export type Sex = 'male' | 'female';

export interface BodyProfile {
  sex: Sex | null;
  heightCm: number | null;
  weightKg: number | null;
  birthYear: number | null;
}

export function ageFrom(birthYear: number | null, now = new Date()): number | null {
  if (birthYear == null) return null;
  const age = now.getFullYear() - birthYear;
  return age >= 10 && age <= 110 ? age : null;
}

/** Body-mass index, or null without height and weight. */
export function bmi(weightKg: number | null, heightCm: number | null): number | null {
  if (!weightKg || !heightCm) return null;
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/** WHO adult bands. Only a population reference: it ignores muscle mass. */
export type BmiBand = 'under' | 'normal' | 'over' | 'obese';
export function bmiBand(value: number): BmiBand {
  if (value < 18.5) return 'under';
  if (value < 25) return 'normal';
  if (value < 30) return 'over';
  return 'obese';
}

/** Resting energy expenditure in kcal/day (Mifflin-St Jeor), or null when data is missing. */
export function restingKcalPerDay(p: BodyProfile, now = new Date()): number | null {
  const age = ageFrom(p.birthYear, now);
  if (!p.sex || !p.heightCm || !p.weightKg || age == null) return null;
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * age;
  return base + (p.sex === 'male' ? 5 : -161);
}

/** Factor that turns a standard MET into a corrected MET for this person (1 when unknown). */
export function metCorrection(p: BodyProfile, now = new Date()): number {
  const rest = restingKcalPerDay(p, now);
  if (rest == null || !p.weightKg) return 1;
  // kcal/day → ml O2/kg/min, using 5 kcal per litre of oxygen.
  const mlPerKgMin = ((rest / 1440) * 1000) / 5 / p.weightKg;
  return 3.5 / mlPerKgMin;
}

export interface KcalInput {
  /** MET of each exercise, weighted by how many sets were done with it. */
  exercises: { met: number | null; doneSets: number }[];
  activeSeconds: number;
}

/** Fallback for exercises without a MET: general resistance training (Compendium 2024). */
export const DEFAULT_STRENGTH_MET = 3.5;

/** Estimated kcal for a session, or null without body weight. */
export function sessionKcal(input: KcalInput, p: BodyProfile, now = new Date()): number | null {
  if (!p.weightKg || input.activeSeconds <= 0) return null;
  const done = input.exercises.filter((e) => e.doneSets > 0);
  const sets = done.reduce((a, e) => a + e.doneSets, 0);
  if (sets === 0) return null;
  const met = done.reduce((a, e) => a + (e.met ?? DEFAULT_STRENGTH_MET) * e.doneSets, 0) / sets;
  const hours = input.activeSeconds / 3600;
  return met * metCorrection(p, now) * p.weightKg * hours;
}

/** Load lifted relative to body weight (e.g. 1.5 × BW), or null without body weight. */
export function relativeToBodyWeight(loadKg: number | null, weightKg: number | null): number | null {
  if (loadKg == null || !weightKg) return null;
  return loadKg / weightKg;
}
