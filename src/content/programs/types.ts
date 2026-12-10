import type { Difficulty, ProgramGoal, SetConfiguration, WeekModifier } from '@/domain/types';

export interface Localized {
  es: string;
  en: string;
}

export interface TemplateExercise {
  /** RepDB slug (catalog id is `repdb:<slug>`). */
  exercise: string;
  config: Partial<SetConfiguration>;
  notes?: Localized;
  /** Exercises sharing this key are done in rounds (circuit ladder). */
  circuit?: string;
}

export interface TemplateDay {
  name: Localized;
  exercises: TemplateExercise[];
}

export type TemplateTag = 'full_body' | 'upper_lower' | 'ppl' | 'short' | 'home' | 'dumbbells' | 'no_equipment' | 'gym' | 'calisthenics' | 'beginner_friendly';

/**
 * Official program template. Templates live in code and are immutable:
 * using one creates an independent user copy in the database.
 */
export interface ProgramTemplate {
  id: string;
  version: number;
  name: Localized;
  summary: Localized;
  description: Localized;
  goal: ProgramGoal;
  level: Difficulty;
  weeks: number;
  daysPerWeek: number;
  /** Target session length used for filtering (the real estimate is computed). */
  targetMinutes: number;
  tags: TemplateTag[];
  strategy: Localized;
  instructions: Localized;
  rationale: Localized;
  weekPlan: WeekModifier[];
  days: TemplateDay[];
}
