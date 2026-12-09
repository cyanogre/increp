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

/** Body profile from the stored preferences (weight always in kg). */
export function bodyOf(prefs: { sex: Sex | null; heightCm: number | null; bodyWeightKg: number | null; birthYear: number | null }): BodyProfile {
  return { sex: prefs.sex, heightCm: prefs.heightCm, weightKg: prefs.bodyWeightKg, birthYear: prefs.birthYear };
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

/** Builds the kcal input of a workout session (done and partial sets count). */
export function sessionKcalInput(
  session: { exercises: { exerciseId: string; sets: { status: string }[] }[] },
  activeSeconds: number,
  metOf: (exerciseId: string) => number | null,
): KcalInput {
  return {
    exercises: session.exercises.map((e) => ({ met: metOf(e.exerciseId), doneSets: e.sets.filter((x) => x.status === 'done' || x.status === 'partial').length })),
    activeSeconds,
  };
}

/** Estimated kcal of a planned session: average MET over its sets, for its expected length. */
export function plannedSessionKcal(exercises: { met: number | null; sets: number }[], minutes: number, p: BodyProfile, now = new Date()): number | null {
  return sessionKcal({ exercises: exercises.map((e) => ({ met: e.met, doneSets: e.sets })), activeSeconds: minutes * 60 }, p, now);
}

/**
 * Physical-activity multiplier for maintenance calories from training days
 * per week (common Harris-Benedict style bands; daily life outside training
 * is assumed to be mostly sedentary).
 */
export function activityFactor(trainingDaysPerWeek: number | null): number {
  const d = trainingDaysPerWeek ?? 0;
  if (d <= 0) return 1.2;
  if (d <= 3) return 1.375;
  if (d <= 5) return 1.55;
  return 1.725;
}

export interface EnergyGuide {
  restingKcal: number;
  maintenanceKcal: number;
  /** Suggested daily intake for the goal; null means "around maintenance". */
  targetKcal: { min: number; max: number } | null;
  proteinGrams: { min: number; max: number };
}

const round50 = (v: number) => Math.round(v / 50) * 50;

/**
 * Daily energy and protein guide. Fat loss: a moderate 10–20 % deficit that
 * never goes below resting expenditure nor 1,200 (women) / 1,500 (men)
 * kcal. Muscle gain: a small surplus. Protein ranges follow the ISSN
 * position stand (1.4–2.0 g/kg, up to 2.2 g/kg in a deficit). Returns null
 * when the body profile is incomplete.
 */
export function energyGuide(p: BodyProfile, trainingDaysPerWeek: number | null, goal: string | null, now = new Date()): EnergyGuide | null {
  const rest = restingKcalPerDay(p, now);
  if (rest == null || !p.weightKg || !p.sex) return null;
  const maintenance = rest * activityFactor(trainingDaysPerWeek);
  let target: EnergyGuide['targetKcal'] = null;
  let protein = { min: 1.4, max: 2 };
  if (goal === 'fat_loss') {
    const floor = Math.max(rest, p.sex === 'female' ? 1200 : 1500);
    const min = round50(Math.max(floor, maintenance * 0.8));
    const max = round50(Math.max(floor, maintenance * 0.9));
    target = { min, max: Math.max(min, max) };
    protein = { min: 1.8, max: 2.2 };
  } else if (goal === 'hypertrophy') {
    target = { min: round50(maintenance + 150), max: round50(maintenance + 300) };
    protein = { min: 1.6, max: 2.2 };
  }
  return {
    restingKcal: Math.round(rest),
    maintenanceKcal: round50(maintenance),
    targetKcal: target,
    proteinGrams: { min: Math.round(protein.min * p.weightKg), max: Math.round(protein.max * p.weightKg) },
  };
}
