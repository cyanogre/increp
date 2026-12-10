/**
 * INCREP domain types.
 *
 * This module is framework-free: no React, no React Native, no Expo. Everything
 * here is plain data so it can be persisted, exported and unit tested.
 *
 * Units: every load is stored in KILOGRAMS. Conversion to pounds happens only
 * at the presentation layer (see units.ts).
 */

export type ID = string;
export type Locale = 'es' | 'en';
export const SUPPORTED_LOCALES: Locale[] = ['es', 'en'];

/** How a set is measured. For `time`, "reps" fields hold seconds. */
export type TrackingMode = 'reps' | 'time';

// ---------------------------------------------------------------------------
// Set configuration (the planned ladder of one exercise inside a program)
// ---------------------------------------------------------------------------

/** Per-set manual override. Any field left undefined uses the formula. */
export interface SetOverride {
  reps?: number;
  /** kg. `null` explicitly means "no load" for that set. */
  load?: number | null;
  restSeconds?: number;
  rir?: number | null;
}

/** Optional warm-up set expressed relative to the first work set. */
export interface WarmupSet {
  reps: number;
  /** Percentage (0–100) of the first work-set load. Ignored when no load. */
  loadPercent: number;
}

/**
 * Configuration of an ascending ladder.
 *
 *   targetReps(i) = startReps + (i − 1) × repIncrement     (i is 1-based)
 *   targetLoad(i) = startLoad + (i − 1) × loadIncrement
 *
 * Every set can be overridden individually via `overrides` (0-based keys).
 */
export interface SetConfiguration {
  tracking: TrackingMode;
  startReps: number;
  repIncrement: number;
  setCount: number;
  /** kg; `null` = load decided during the workout (or bodyweight). */
  startLoad: number | null;
  /** kg added (or removed when negative) on each subsequent set. */
  loadIncrement: number;
  restSeconds: number;
  /** Target repetitions in reserve for work sets. */
  targetRir: number | null;
  /** Overall effort target for the exercise, RPE scale 1–10. */
  targetRpe: number | null;
  warmups: WarmupSet[];
  overrides: Record<string, SetOverride>;
}

export type SetKind = 'warmup' | 'work';

/** A concrete planned set produced by the ladder engine. */
export interface PlannedSet {
  kind: SetKind;
  /** 0-based index inside its kind (warm-ups and work sets count separately). */
  index: number;
  reps: number;
  load: number | null;
  restSeconds: number;
  rir: number | null;
  /** True when this work set deviates from the formula due to an override. */
  overridden: boolean;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export type ExerciseSource = 'repdb' | 'custom';
export type ExerciseCategory = 'strength' | 'stretching' | 'cardio' | 'olympic' | 'plyometrics';
export type ForceType = 'push' | 'pull' | 'static' | 'dynamic';
export type Mechanic = 'compound' | 'isolation';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type MuscleRole = 'primary' | 'secondary';

export interface ExerciseText {
  name: string;
  aliases: string[];
  description: string | null;
  instructions: string[];
  tips: string[];
}

export interface Exercise {
  id: ID;
  source: ExerciseSource;
  /** Identifier in the original source (RepDB slug). */
  sourceId: string | null;
  sourceVersion: string | null;
  category: ExerciseCategory | null;
  forceType: ForceType | null;
  mechanic: Mechanic | null;
  difficulty: Difficulty | null;
  bodyPart: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  /** Equipment ids. Empty array = bodyweight. */
  equipment: string[];
  tags: string[];
  goals: string[];
  variationGroup: string | null;
  isUnilateral: boolean;
  isBodyweight: boolean;
  met: number | null;
  tracking: TrackingMode;
  /** Image keys for bundled catalog art, or a file URI for custom images. */
  images: { start?: string; peak?: string; main?: string; customUri?: string };
  /** Localized texts keyed by locale. */
  texts: Partial<Record<string, ExerciseText>>;
  /** Exercise this custom one was created from, if any. */
  basedOn: ID | null;
  deprecated: boolean;
  createdAt: number;
  updatedAt: number;
}

// ---------------------------------------------------------------------------
// Programs
// ---------------------------------------------------------------------------

export type ProgramGoal =
  | 'general'
  | 'hypertrophy'
  | 'strength'
  | 'endurance'
  | 'calisthenics'
  | 'mobility'
  | 'fat_loss';

export type ProgramStatus = 'draft' | 'active' | 'paused' | 'archived' | 'completed';

export type WeekKind = 'base' | 'build' | 'peak' | 'deload';

/**
 * Week-level modifier applied on top of every exercise of a program. This is
 * the *program-level* progression (layer 3), independent from the ladder
 * inside a session (layer 1) and from session-to-session recommendations
 * (layer 2).
 */
export interface WeekModifier {
  kind: WeekKind;
  repsDelta: number;
  setsDelta: number;
  /** 100 = unchanged. */
  loadPercent: number;
  rirDelta: number;
}

export interface ProgramExercise {
  id: ID;
  exerciseId: ID;
  position: number;
  config: SetConfiguration;
  notes: string;
  /** Circuit key shared with neighbouring exercises (see domain/circuit.ts). */
  circuit?: string | null;
}

export interface ProgramDay {
  id: ID;
  position: number;
  name: string;
  notes: string;
  exercises: ProgramExercise[];
}

export interface Program {
  id: ID;
  /** Official template this program was created from (never modified). */
  templateId: string | null;
  templateVersion: number | null;
  name: string;
  description: string;
  goal: ProgramGoal;
  level: Difficulty;
  weeks: number;
  weekPlan: WeekModifier[];
  status: ProgramStatus;
  currentWeek: number; // 1-based
  currentDayIndex: number; // 0-based index into days
  startedAt: number | null;
  notes: string;
  days: ProgramDay[];
  createdAt: number;
  updatedAt: number;
}

// ---------------------------------------------------------------------------
// Workout sessions (what really happened)
// ---------------------------------------------------------------------------

export type SetStatus = 'pending' | 'done' | 'partial' | 'skipped';
export type SessionExerciseStatus = 'pending' | 'active' | 'done' | 'skipped';
export type SessionStatus = 'active' | 'paused' | 'completed' | 'abandoned';

export interface PlannedValues {
  reps: number;
  load: number | null;
  rir: number | null;
  restSeconds: number;
}

export interface ActualValues {
  reps: number | null;
  load: number | null;
  rir: number | null;
}

export interface SessionSet {
  id: ID;
  kind: SetKind;
  planned: PlannedValues;
  actual: ActualValues;
  status: SetStatus;
  /** Planned values were edited during the session. */
  modified: boolean;
  /** Set added during the session (not part of the original plan). */
  added: boolean;
  /** User reported pain / discomfort on this set. */
  pain: boolean;
  completedAt: number | null;
}

export interface SessionExercise {
  id: ID;
  exerciseId: ID;
  /** Name snapshot at session time, so history survives renames. */
  exerciseName: string;
  programExerciseId: ID | null;
  /** Snapshot of the configuration that generated the plan. */
  config: SetConfiguration;
  substitutedFrom: ID | null;
  /** Circuit key: exercises sharing it are done in rounds (A₁ B₁ C₁ → A₂ …). */
  circuit?: string | null;
  status: SessionExerciseStatus;
  notes: string;
  sets: SessionSet[];
}

export interface RestTimer {
  startedAt: number;
  endsAt: number;
  afterSetId: ID | null;
}

export interface WorkoutSession {
  id: ID;
  programId: ID | null;
  programDayId: ID | null;
  programWeek: number | null;
  name: string;
  status: SessionStatus;
  startedAt: number;
  endedAt: number | null;
  pausedAt: number | null;
  pausedTotalMs: number;
  currentExerciseIndex: number;
  rest: RestTimer | null;
  notes: string;
  /** Session RPE 1–10 (optional, asked at the end). */
  sessionRpe: number | null;
  exercises: SessionExercise[];
  updatedAt: number;
}

// ---------------------------------------------------------------------------
// Records & recommendations
// ---------------------------------------------------------------------------

export type RecordType =
  | 'max_load'
  | 'e1rm'
  | 'max_reps'
  | 'best_set_volume'
  | 'session_volume'
  | 'max_duration';

export interface PersonalRecord {
  id: ID;
  exerciseId: ID;
  type: RecordType;
  value: number;
  reps: number | null;
  load: number | null;
  sessionId: ID;
  setId: ID | null;
  achievedAt: number;
  /** Estimated metrics (e1RM) are flagged so the UI can label them. */
  estimated: boolean;
}

export type RecommendationKind =
  | 'maintain'
  | 'increase_load'
  | 'decrease_load'
  | 'increase_start_reps'
  | 'decrease_start_reps'
  | 'change_increment'
  | 'change_sets'
  | 'increase_rest'
  | 'deload';

export type RecommendationStatus = 'pending' | 'accepted' | 'rejected' | 'modified' | 'expired';

export interface RecommendationReason {
  /** i18n key under `progression.reasons`. */
  key: string;
  params: Record<string, string | number>;
}

export interface Recommendation {
  kind: RecommendationKind;
  /** Only the fields to change. Never more than one parameter family. */
  changes: Partial<SetConfiguration>;
  reason: RecommendationReason;
  confidence: 'low' | 'medium' | 'high';
  /** Temporary changes (e.g. deload) are meant for the next session only. */
  temporary: boolean;
}
