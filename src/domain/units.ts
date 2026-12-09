/**
 * Numeric helpers and unit conversion.
 *
 * Loads are stored in kilograms with at most 4 decimals. Rounding to "plate
 * steps" happens with integer arithmetic to avoid binary floating point drift
 * (e.g. 0.1 + 0.2), so records never show values like 62.49999.
 */

export type WeightUnit = 'kg' | 'lb';

export const KG_PER_LB = 0.45359237;

/** Round to a fixed number of decimals without floating noise. */
export function roundDecimals(value: number, decimals = 4): number {
  if (!Number.isFinite(value)) return 0;
  const f = 10 ** decimals;
  return Math.round((value + Number.EPSILON * Math.sign(value)) * f) / f;
}

/** Round `value` to the nearest multiple of `step` (step > 0). */
export function roundToStep(value: number, step: number): number {
  if (!Number.isFinite(value)) return 0;
  if (!(step > 0)) return roundDecimals(value);
  // Work in integer "micro steps" to keep the arithmetic exact.
  const scale = 10000;
  const s = Math.round(step * scale);
  const v = Math.round(value * scale);
  const rounded = Math.round(v / s) * s;
  return roundDecimals(rounded / scale);
}

/** Floor to a multiple of step (used when reducing loads conservatively). */
export function floorToStep(value: number, step: number): number {
  if (!(step > 0)) return roundDecimals(value);
  const scale = 10000;
  const s = Math.round(step * scale);
  const v = Math.round(value * scale);
  return roundDecimals((Math.floor(v / s) * s) / scale);
}

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return roundDecimals(lb * KG_PER_LB, 4);
}

/** Convert a stored kg value to the display unit. */
export function toDisplayWeight(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? kg : kgToLb(kg);
}

/** Convert a user-entered value in the display unit to kg for storage. */
export function fromDisplayWeight(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? roundDecimals(value, 4) : lbToKg(value);
}

/**
 * Value rounded for display: up to 2 decimals, trailing zeros removed by the
 * formatter. Pounds use 1 decimal (plates are rarely finer).
 */
export function displayWeightValue(kg: number, unit: WeightUnit): number {
  const v = toDisplayWeight(kg, unit);
  return unit === 'kg' ? roundDecimals(v, 2) : roundDecimals(v, 1);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Epley estimate of a one-repetition maximum. Only meaningful for ≤12 reps. */
export function estimateOneRepMax(load: number, reps: number): number | null {
  if (!(load > 0) || !(reps >= 1) || reps > 12) return null;
  if (reps === 1) return roundDecimals(load, 2);
  return roundDecimals(load * (1 + reps / 30), 2);
}
