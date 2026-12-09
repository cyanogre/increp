/**
 * Program analysis for the builder: totals, estimated duration, muscle
 * distribution, required equipment and possible imbalances.
 *
 * Muscle "sets" use a simple, documented convention: a work set counts 1 for
 * each primary muscle and 0.5 for each secondary muscle. It is an estimate of
 * distribution, not a physiological measurement.
 */
import {
  EXERCISE_TRANSITION_SECONDS,
  estimateExerciseSeconds,
  generateLadder,
  summarizeLadder,
} from './ladder';
import { MUSCLE_GROUPS, muscleGroupOf, type MuscleGroup } from './taxonomy';
import type { ProgramDay, SetConfiguration, TrackingMode } from './types';
import { roundDecimals } from './units';

export interface ExerciseMeta {
  id: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string[];
  isUnilateral: boolean;
  forceType: string | null;
  bodyPart: string | null;
  tracking: TrackingMode;
}

export type MetaLookup = (exerciseId: string) => ExerciseMeta | undefined;

export const PRIMARY_WEIGHT = 1;
export const SECONDARY_WEIGHT = 0.5;

export function addMuscleSets(target: Record<string, number>, meta: ExerciseMeta | undefined, sets: number): void {
  if (!meta || sets <= 0) return;
  for (const m of meta.primaryMuscles) target[m] = (target[m] ?? 0) + sets * PRIMARY_WEIGHT;
  for (const m of meta.secondaryMuscles) {
    if (meta.primaryMuscles.includes(m)) continue;
    target[m] = (target[m] ?? 0) + sets * SECONDARY_WEIGHT;
  }
}

/**
 * Weighted sets per muscle *group* for one exercise: a set counts 1 for a
 * group when any primary muscle belongs to it, otherwise 0.5 when a secondary
 * one does. A set never counts twice for the same group.
 */
export function addGroupSets(target: Record<string, number>, meta: ExerciseMeta | undefined, sets: number): void {
  if (!meta || sets <= 0) return;
  const weight: Record<string, number> = {};
  for (const m of meta.secondaryMuscles) {
    const g = muscleGroupOf(m);
    if (g) weight[g] = Math.max(weight[g] ?? 0, SECONDARY_WEIGHT);
  }
  for (const m of meta.primaryMuscles) {
    const g = muscleGroupOf(m);
    if (g) weight[g] = PRIMARY_WEIGHT;
  }
  for (const [g, w] of Object.entries(weight)) target[g] = (target[g] ?? 0) + w * sets;
}

export function emptyGroupTotals(): Record<MuscleGroup, number> {
  return Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, 0])) as Record<MuscleGroup, number>;
}

export function normalizeGroupTotals(raw: Record<string, number>): Record<MuscleGroup, number> {
  const out = emptyGroupTotals();
  for (const g of MUSCLE_GROUPS) out[g] = roundDecimals(raw[g] ?? 0, 1);
  return out;
}

export interface DayAnalysis {
  dayId: string;
  exerciseCount: number;
  setCount: number;
  totalReps: number;
  totalSeconds: number; // time-tracked work
  volume: number | null;
  estimatedSeconds: number;
  restSeconds: number;
  muscleSets: Record<string, number>;
  groupSets: Record<MuscleGroup, number>;
  equipment: string[];
}

export function analyzeDay(day: ProgramDay, lookup: MetaLookup, loadStep = 2.5): DayAnalysis {
  let setCount = 0;
  let totalReps = 0;
  let totalSeconds = 0;
  let volume: number | null = null;
  let estimated = 0;
  let rest = 0;
  const muscleSets: Record<string, number> = {};
  const groupSets: Record<string, number> = {};
  const equipment = new Set<string>();
  day.exercises.forEach((pe, i) => {
    const meta = lookup(pe.exerciseId);
    const sets = generateLadder(pe.config, loadStep);
    const sum = summarizeLadder(sets);
    setCount += sum.setCount;
    if (pe.config.tracking === 'time') totalSeconds += sum.totalReps;
    else totalReps += sum.totalReps;
    if (sum.volume != null) volume = (volume ?? 0) + sum.volume;
    estimated += estimateExerciseSeconds(pe.config, loadStep, meta?.isUnilateral ?? false);
    if (i < day.exercises.length - 1) estimated += EXERCISE_TRANSITION_SECONDS;
    rest += sum.totalRestSeconds;
    addMuscleSets(muscleSets, meta, sum.setCount);
    addGroupSets(groupSets, meta, sum.setCount);
    meta?.equipment.forEach((e) => equipment.add(e));
  });
  return {
    dayId: day.id,
    exerciseCount: day.exercises.length,
    setCount,
    totalReps,
    totalSeconds,
    volume: volume == null ? null : roundDecimals(volume, 2),
    estimatedSeconds: estimated,
    restSeconds: rest,
    muscleSets,
    groupSets: normalizeGroupTotals(groupSets),
    equipment: [...equipment].sort(),
  };
}

export interface Imbalance {
  key: 'push_pull' | 'quad_posterior' | 'missing_group' | 'high_group_volume' | 'chest_back';
  params: Record<string, string | number>;
}

export interface ProgramAnalysis {
  days: DayAnalysis[];
  weeklyMuscleSets: Record<string, number>;
  weeklyGroupSets: Record<MuscleGroup, number>;
  equipment: string[];
  averageSessionSeconds: number;
  imbalances: Imbalance[];
}

/**
 * Weekly weighted sets above which the builder shows an informative note.
 * Groups made of several muscles (legs, back, arms, shoulders) naturally
 * accumulate more sets than single-muscle groups.
 */
export const HIGH_GROUP_VOLUME: Record<MuscleGroup, number> = {
  chest: 24,
  back: 36,
  shoulders: 30,
  arms: 36,
  forearms: 24,
  core: 30,
  glutes: 30,
  legs: 36,
  calves: 24,
};

const UPPER = new Set(['chest', 'back', 'shoulders', 'upper_arms', 'lower_arms']);

export function analyzeProgram(days: ProgramDay[], lookup: MetaLookup, loadStep = 2.5): ProgramAnalysis {
  const analyses = days.map((d) => analyzeDay(d, lookup, loadStep));
  const weeklyMuscleSets: Record<string, number> = {};
  for (const a of analyses) for (const [m, v] of Object.entries(a.muscleSets)) weeklyMuscleSets[m] = (weeklyMuscleSets[m] ?? 0) + v;
  const weeklyGroupRaw: Record<string, number> = {};
  for (const a of analyses) for (const [g, v] of Object.entries(a.groupSets)) weeklyGroupRaw[g] = (weeklyGroupRaw[g] ?? 0) + v;
  const weeklyGroupSets = normalizeGroupTotals(weeklyGroupRaw);
  const equipment = [...new Set(analyses.flatMap((a) => a.equipment))].sort();

  // Push/pull balance for the upper body, counted per exercise force type.
  let push = 0;
  let pull = 0;
  for (const d of days)
    for (const pe of d.exercises) {
      const meta = lookup(pe.exerciseId);
      if (!meta || !UPPER.has(meta.bodyPart ?? '')) continue;
      if (meta.forceType === 'push') push += pe.config.setCount;
      if (meta.forceType === 'pull') pull += pe.config.setCount;
    }
  const imbalances: Imbalance[] = [];
  if (push >= 6 && pull < push / 1.75) imbalances.push({ key: 'push_pull', params: { push, pull } });
  else if (pull >= 6 && push < pull / 1.75) imbalances.push({ key: 'push_pull', params: { push, pull } });

  const quads = weeklyMuscleSets['quadriceps'] ?? 0;
  const posterior = (weeklyMuscleSets['hamstrings'] ?? 0) + (weeklyMuscleSets['gluteus_maximus'] ?? 0) * 0.5;
  if (quads >= 6 && posterior < quads / 2)
    imbalances.push({ key: 'quad_posterior', params: { quads: roundDecimals(quads, 1), posterior: roundDecimals(posterior, 1) } });

  const total = Object.values(weeklyGroupSets).reduce((a, b) => a + b, 0);
  if (total >= 20) {
    for (const g of ['chest', 'back', 'shoulders', 'legs', 'glutes'] as MuscleGroup[]) {
      if ((weeklyGroupSets[g] ?? 0) === 0) imbalances.push({ key: 'missing_group', params: { group: g } });
    }
  }
  for (const g of MUSCLE_GROUPS) {
    if ((weeklyGroupSets[g] ?? 0) > HIGH_GROUP_VOLUME[g])
      imbalances.push({ key: 'high_group_volume', params: { group: g, sets: weeklyGroupSets[g] } });
  }
  const avg = analyses.length ? analyses.reduce((a, d) => a + d.estimatedSeconds, 0) / analyses.length : 0;
  return {
    days: analyses,
    weeklyMuscleSets,
    weeklyGroupSets,
    equipment,
    averageSessionSeconds: Math.round(avg),
    imbalances,
  };
}

/** Quick ladder numbers for any configuration (used by builders and cards). */
export function configTotals(config: SetConfiguration, loadStep = 2.5) {
  return summarizeLadder(generateLadder(config, loadStep));
}
