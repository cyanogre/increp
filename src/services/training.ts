/**
 * Training services: turn programs into planned sessions and close sessions
 * (records, recommendations, program advance). Glue between the pure domain
 * and the repositories; no UI here.
 */
import type { Db } from '@/data/db';
import { getExerciseDefault } from '@/data/repos/exercises';
import { advanceProgram, getProgram } from '@/data/repos/programs';
import { recordSession } from '@/data/repos/records';
import {
  consumeTemporaryAdjustments,
  generateRecommendations,
  pendingTemporaryAdjustments,
  type StoredRecommendation,
} from '@/data/repos/recommendations';
import { lastLoadsContext, saveSession } from '@/data/repos/sessions';
import type { Preferences } from '@/data/repos/preferences';
import { applyWeekModifier, defaultSetConfiguration } from '@/domain/ladder';
import { applyRecommendation } from '@/domain/progression';
import type { RecordEvaluation } from '@/domain/records';
import type { Exercise, Program, SetConfiguration, WeekModifier, WorkoutSession } from '@/domain/types';
import { roundToStep } from '@/domain/units';
import type { CreateSessionInput, PlanItem } from '@/domain/workout';

export interface PlannedSession extends CreateSessionInput {
  /** Accepted temporary adjustments consumed by this session. */
  temporaryIds: string[];
}

type NameOf = (exerciseId: string) => string;

interface WeekContext {
  program: Program;
  mod: WeekModifier | null;
  loadStepKg: number;
}

/**
 * Loads remembered from the last session are scaled by the current week's
 * load percentage, undoing the percentage of the week they were lifted in
 * (so a deload week at 90 % does not drag the following weeks down).
 */
export function scalePrefill(
  loads: (number | null)[],
  fromPercent: number,
  toPercent: number,
  loadStepKg: number,
): (number | null)[] {
  if (fromPercent === toPercent || fromPercent <= 0) return loads;
  const f = toPercent / fromPercent;
  return loads.map((l) => (l == null || l <= 0 ? l : Math.max(0, roundToStep(l * f, loadStepKg))));
}

async function planItem(
  db: Db,
  exerciseId: string,
  name: string,
  programExerciseId: string | null,
  config: SetConfiguration,
  temporaryIds: string[],
  week?: WeekContext,
): Promise<PlanItem> {
  let cfg = config;
  const temp = await pendingTemporaryAdjustments(db, exerciseId, programExerciseId);
  if (temp.ids.length) {
    cfg = applyRecommendation(cfg, temp.changes);
    temporaryIds.push(...temp.ids);
  }
  let prefill: (number | null)[] | null = null;
  if (cfg.startLoad == null) {
    const last = await lastLoadsContext(db, exerciseId);
    if (last) {
      prefill = last.loads;
      if (week) {
        const from =
          last.programId === week.program.id && last.programWeek
            ? (week.program.weekPlan[last.programWeek - 1]?.loadPercent ?? 100)
            : 100;
        prefill = scalePrefill(prefill, from, week.mod?.loadPercent ?? 100, week.loadStepKg);
      }
    }
  }
  return { exerciseId, exerciseName: name, programExerciseId, config: cfg, prefillLoads: prefill ?? undefined };
}

/** Plan the session for a program day (defaults to the program's current day). */
export async function planProgramDay(
  db: Db,
  program: Program,
  nameOf: NameOf,
  loadStepKg: number,
  dayIndex = program.currentDayIndex,
): Promise<PlannedSession> {
  const day = program.days[dayIndex] ?? program.days[0];
  if (!day) throw new Error('program_without_days');
  const week = Math.min(Math.max(1, program.currentWeek), program.weeks);
  const mod = program.weekPlan[week - 1] ?? null;
  const temporaryIds: string[] = [];
  const items: PlanItem[] = [];
  for (const pe of day.exercises) {
    const config = applyWeekModifier(pe.config, mod, loadStepKg);
    const item = await planItem(db, pe.exerciseId, nameOf(pe.exerciseId), pe.id, config, temporaryIds, { program, mod, loadStepKg });
    items.push({ ...item, circuit: pe.circuit ?? null });
  }
  return {
    name: `${program.name} · ${day.name}`,
    programId: program.id,
    programDayId: day.id,
    programWeek: week,
    items,
    temporaryIds,
  };
}

/** Configuration used when an exercise is added outside a program. */
export async function habitualConfig(db: Db, exercise: Exercise, prefs: Preferences): Promise<SetConfiguration> {
  const saved = await getExerciseDefault(db, exercise.id);
  if (saved) return saved;
  const isTime = exercise.tracking === 'time';
  return defaultSetConfiguration({
    tracking: exercise.tracking,
    startReps: isTime ? 20 : prefs.defaultStartReps,
    repIncrement: isTime ? 5 : prefs.defaultRepIncrement,
    setCount: prefs.defaultSetCount,
    restSeconds: prefs.defaultRestSeconds,
    targetRir: isTime ? null : prefs.defaultTargetRir,
  });
}

export async function planSingleExercise(db: Db, exercise: Exercise, name: string, prefs: Preferences): Promise<PlanItem> {
  const temporaryIds: string[] = [];
  return planItem(db, exercise.id, name, null, await habitualConfig(db, exercise, prefs), temporaryIds);
}

export interface FinishResult {
  records: RecordEvaluation[];
  recommendations: StoredRecommendation[];
  program: Program | null;
}

/** Persist a finished session and run every post-session process. */
export async function closeSession(
  db: Db,
  session: WorkoutSession,
  opts: { progressionEnabled: boolean; loadStepKg: number; maxLastSetReps: number },
): Promise<FinishResult> {
  await saveSession(db, session);
  if (session.status !== 'completed') return { records: [], recommendations: [], program: null };
  const records = await recordSession(db, session);
  const recommendations = opts.progressionEnabled
    ? await generateRecommendations(db, session, { loadStep: opts.loadStepKg, maxLastSetReps: opts.maxLastSetReps, timeStep: 5 })
    : [];
  let program: Program | null = null;
  if (session.programId && session.programDayId) {
    program = await advanceProgram(db, session.programId, session.programDayId);
  }
  return { records, recommendations, program };
}

export { consumeTemporaryAdjustments, getProgram };
