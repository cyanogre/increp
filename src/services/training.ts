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
import { lastLoads, saveSession } from '@/data/repos/sessions';
import type { Preferences } from '@/data/repos/preferences';
import { applyWeekModifier, defaultSetConfiguration } from '@/domain/ladder';
import { applyRecommendation } from '@/domain/progression';
import type { RecordEvaluation } from '@/domain/records';
import type { Exercise, Program, SetConfiguration, WorkoutSession } from '@/domain/types';
import type { CreateSessionInput, PlanItem } from '@/domain/workout';

export interface PlannedSession extends CreateSessionInput {
  /** Accepted temporary adjustments consumed by this session. */
  temporaryIds: string[];
}

type NameOf = (exerciseId: string) => string;

async function planItem(
  db: Db,
  exerciseId: string,
  name: string,
  programExerciseId: string | null,
  config: SetConfiguration,
  temporaryIds: string[],
): Promise<PlanItem> {
  let cfg = config;
  const temp = await pendingTemporaryAdjustments(db, exerciseId, programExerciseId);
  if (temp.ids.length) {
    cfg = applyRecommendation(cfg, temp.changes);
    temporaryIds.push(...temp.ids);
  }
  const prefill = cfg.startLoad == null ? await lastLoads(db, exerciseId) : null;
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
    items.push(await planItem(db, pe.exerciseId, nameOf(pe.exerciseId), pe.id, config, temporaryIds));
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
