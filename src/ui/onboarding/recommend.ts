import type { Difficulty, ProgramGoal } from '@/domain/types';

const LEVEL_RANK: Record<Difficulty, number> = { beginner: 0, intermediate: 1, advanced: 2 };

export interface TemplateFacts {
  id: string;
  goal: ProgramGoal;
  level: Difficulty;
  daysPerWeek: number;
  /** Estimated session length (minutes). */
  minutes: number;
  /** False when the active equipment profile lacks something it needs. */
  compatible: boolean | null;
}

export interface Answers {
  goal: ProgramGoal | null;
  experience: Difficulty | null;
  daysPerWeek: number | null;
  maxMinutes: number | null;
}

/**
 * Transparent scoring of official templates against onboarding answers.
 * Incompatible equipment, a harder level, more days than available or
 * sessions over 10 min longer than the time available rule a template out;
 * the rest are ordered by how well they fit.
 */
export function scoreTemplate(t: TemplateFacts, a: Answers): number | null {
  if (t.compatible === false) return null;
  if (a.experience && LEVEL_RANK[t.level] > LEVEL_RANK[a.experience]) return null;
  if (a.daysPerWeek && t.daysPerWeek > a.daysPerWeek) return null;
  if (a.maxMinutes && t.minutes > a.maxMinutes + 10) return null;
  let score = 0;
  if (a.goal) score += t.goal === a.goal ? 4 : a.goal === 'fat_loss' && t.goal === 'endurance' ? 3 : t.goal === 'general' ? (a.goal === 'fat_loss' ? 2 : 1) : 0;
  if (a.experience) score += t.level === a.experience ? 2 : 1;
  if (a.daysPerWeek) score += t.daysPerWeek === a.daysPerWeek ? 2 : 1;
  if (a.maxMinutes) score += t.minutes <= a.maxMinutes ? 1 : -1;
  return score;
}

export function recommendTemplates<T extends TemplateFacts>(templates: T[], a: Answers, limit = 3): T[] {
  return templates
    .map((t) => ({ t, s: scoreTemplate(t, a) }))
    .filter((x): x is { t: T; s: number } => x.s != null && x.s > 0)
    .sort((x, y) => y.s - x.s || x.t.minutes - y.t.minutes)
    .slice(0, limit)
    .map((x) => x.t);
}
