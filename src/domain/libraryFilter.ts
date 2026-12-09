/**
 * Combinable library filters. Within one dimension values are OR-ed (any
 * selected muscle), across dimensions they are AND-ed (muscle AND equipment).
 */
import { MUSCLE_BY_ID, isCompatible, usesMachine, type MuscleGroup } from './taxonomy';
import type { Exercise } from './types';

export interface LibraryFilters {
  muscles: string[];
  groups: MuscleGroup[];
  equipment: string[];
  categories: string[];
  difficulty: string[];
  bodyParts: string[];
  mechanic: string[];
  source: ('repdb' | 'custom')[];
  favorites: boolean;
  compatibleOnly: boolean;
  bodyweightOnly: boolean;
  /** Hide exercises that need a machine, cable or cardio machine. */
  noMachines: boolean;
  /** Include secondary muscles when filtering by muscle/group. */
  includeSecondary: boolean;
  showExcluded: boolean;
}

export const EMPTY_FILTERS: LibraryFilters = {
  muscles: [],
  groups: [],
  equipment: [],
  categories: [],
  difficulty: [],
  bodyParts: [],
  mechanic: [],
  source: [],
  favorites: false,
  compatibleOnly: false,
  bodyweightOnly: false,
  noMachines: false,
  includeSecondary: false,
  showExcluded: false,
};

export interface FilterContext {
  favorites: Set<string>;
  exclusions: Set<string>;
  /** Equipment available in the active profile. */
  available: Set<string>;
}

export function activeFilterCount(f: LibraryFilters): number {
  return (
    f.muscles.length +
    f.groups.length +
    f.equipment.length +
    f.categories.length +
    f.difficulty.length +
    f.bodyParts.length +
    f.mechanic.length +
    f.source.length +
    (f.bodyweightOnly ? 1 : 0)
  );
}

export function matchesFilters(e: Exercise, f: LibraryFilters, ctx: FilterContext): boolean {
  if (e.deprecated) return false;
  if (!f.showExcluded && ctx.exclusions.has(e.id)) return false;
  if (f.favorites && !ctx.favorites.has(e.id)) return false;
  if (f.compatibleOnly && !isCompatible(e.equipment, ctx.available)) return false;
  if (f.bodyweightOnly && e.equipment.length > 0) return false;
  if (f.noMachines && usesMachine(e.equipment)) return false;
  const muscles = f.includeSecondary ? [...e.primaryMuscles, ...e.secondaryMuscles] : e.primaryMuscles;
  if (f.muscles.length && !f.muscles.some((m) => muscles.includes(m))) return false;
  if (f.groups.length && !muscles.some((m) => f.groups.includes(MUSCLE_BY_ID[m]?.group as MuscleGroup))) return false;
  if (f.equipment.length && !f.equipment.some((q) => e.equipment.includes(q))) return false;
  if (f.categories.length && !(e.category && f.categories.includes(e.category))) return false;
  if (f.difficulty.length && !(e.difficulty && f.difficulty.includes(e.difficulty))) return false;
  if (f.bodyParts.length && !(e.bodyPart && f.bodyParts.includes(e.bodyPart))) return false;
  if (f.mechanic.length && !(e.mechanic && f.mechanic.includes(e.mechanic))) return false;
  if (f.source.length && !f.source.includes(e.source)) return false;
  return true;
}

/**
 * Alternatives for an exercise: same primary muscles (at least one shared,
 * ranked by overlap), compatible with the available equipment, not excluded.
 */
export function findAlternatives(target: Exercise, all: Exercise[], ctx: FilterContext, limit = 12): Exercise[] {
  const prim = new Set(target.primaryMuscles);
  if (prim.size === 0) return [];
  const scored: { e: Exercise; score: number }[] = [];
  for (const e of all) {
    if (e.id === target.id || e.deprecated || ctx.exclusions.has(e.id)) continue;
    if (!isCompatible(e.equipment, ctx.available)) continue;
    const shared = e.primaryMuscles.filter((m) => prim.has(m)).length;
    if (shared === 0) continue;
    let score = shared / Math.max(prim.size, e.primaryMuscles.length);
    if (e.mechanic && e.mechanic === target.mechanic) score += 0.2;
    if (e.forceType && e.forceType === target.forceType) score += 0.15;
    if (e.variationGroup && e.variationGroup === target.variationGroup) score += 0.25;
    if (e.tracking === target.tracking) score += 0.1;
    scored.push({ e, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.e);
}

export function findVariants(target: Exercise, all: Exercise[]): Exercise[] {
  if (!target.variationGroup) return [];
  return all.filter((e) => e.id !== target.id && !e.deprecated && e.variationGroup === target.variationGroup);
}

export interface EquipmentSwap {
  day: number;
  slot: number;
  fromId: string;
  /** Best compatible replacement, or null when none trains the same muscles. */
  toId: string | null;
}

/**
 * Proposed replacements for every exercise of a program that the available
 * equipment cannot cover. Replacements keep the tracking type (reps or time)
 * so the configured ladder still makes sense, and a day never receives the
 * same exercise twice. It only proposes: the caller applies the swaps after
 * the user accepts them.
 */
const LEVEL: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };

/**
 * Extra cost for a replacement that is harder than the original, changes
 * between one-sided and two-sided work or is another kind of exercise (a
 * stretch for a strength move): a swap should keep the session's intent.
 */
function swapPenalty(from: Exercise, to: Exercise): number {
  const harder = Math.max(0, (LEVEL[to.difficulty ?? 'beginner'] ?? 0) - (LEVEL[from.difficulty ?? 'beginner'] ?? 0));
  const otherKind = from.category && to.category && from.category !== to.category ? 12 : 0;
  const otherMechanic = from.mechanic && to.mechanic && from.mechanic !== to.mechanic ? 4 : 0;
  // One level harder is acceptable with a lighter load; two levels is not.
  return (harder >= 2 ? 20 : harder * 2) + (to.isUnilateral !== from.isUnilateral ? 3 : 0) + otherKind + otherMechanic;
}

export function planEquipmentSwaps(
  days: { exercises: { exerciseId: string }[] }[],
  byId: ReadonlyMap<string, Exercise>,
  all: Exercise[],
  ctx: FilterContext,
): EquipmentSwap[] {
  const swaps: EquipmentSwap[] = [];
  days.forEach((d, day) => {
    const taken = new Set(d.exercises.map((x) => x.exerciseId));
    d.exercises.forEach((x, slot) => {
      const ex = byId.get(x.exerciseId);
      if (!ex || isCompatible(ex.equipment, ctx.available)) return;
      const pick =
        findAlternatives(ex, all, ctx, 40)
          .filter((alt) => alt.tracking === ex.tracking && !taken.has(alt.id))
          .map((alt, rank) => ({ alt, cost: rank + swapPenalty(ex, alt) }))
          .sort((a, b) => a.cost - b.cost)[0]?.alt ?? null;
      if (pick) taken.add(pick.id);
      swaps.push({ day, slot, fromId: ex.id, toId: pick?.id ?? null });
    });
  });
  return swaps;
}
