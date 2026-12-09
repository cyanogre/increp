/**
 * Body areas a user can prioritise. They map onto the muscle groups of the
 * taxonomy; `core` is presented as "abs".
 */
import type { MuscleGroup } from './taxonomy';

export const FOCUS_AREAS = ['chest', 'back', 'arms', 'core', 'glutes', 'legs'] as const satisfies readonly MuscleGroup[];
export type FocusArea = (typeof FOCUS_AREAS)[number];
export const MAX_FOCUS_AREAS = 2;

/** Toggle an area, keeping at most two: a third choice replaces the oldest. */
export function toggleFocus(current: readonly FocusArea[], area: FocusArea): FocusArea[] {
  if (current.includes(area)) return current.filter((a) => a !== area);
  return [...current, area].slice(-MAX_FOCUS_AREAS);
}
