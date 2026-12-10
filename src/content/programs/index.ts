/**
 * Official INCREP program templates. They are code, versioned and immutable:
 * "using" a template creates an independent user program in the database,
 * so later template versions never alter what the user already has.
 */
import { normalizeCircuits } from '@/domain/circuit';
import { newId } from '@/domain/ids';
import { sanitizeSetConfiguration } from '@/domain/ladder';
import type { Locale, ProgramDay } from '@/domain/types';
import type { ProgramInput } from '@/data/repos/programs';
import { baseTotal, casaMancuernas, express30, resistencia, sinMaterial } from './general';
import { hibrido5, mancuernasTorsoPierna, ppl3, torsoPierna } from './hypertrophy';
import { calistenia, fuerzaBase } from './strength';
import { enganchadaCasa, escaleraEnganchada } from './circuits';
import { quemaCasa, quemaLibre } from './fatloss';
import type { Localized, ProgramTemplate } from './types';

export type { Localized, ProgramTemplate, TemplateDay, TemplateExercise, TemplateTag } from './types';

export const OFFICIAL_TEMPLATES: readonly ProgramTemplate[] = [
  baseTotal,
  sinMaterial,
  express30,
  casaMancuernas,
  ppl3,
  torsoPierna,
  mancuernasTorsoPierna,
  fuerzaBase,
  resistencia,
  calistenia,
  hibrido5,
  quemaLibre,
  quemaCasa,
  escaleraEnganchada,
  enganchadaCasa,
];

export const catalogIdForSlug = (slug: string) => `repdb:${slug}`;

export function getTemplate(id: string | null | undefined): ProgramTemplate | undefined {
  return id ? OFFICIAL_TEMPLATES.find((t) => t.id === id) : undefined;
}

export function tr(text: Localized, lang: Locale | string): string {
  return lang === 'en' ? text.en : text.es;
}

/** All exercise ids a template references. */
export function templateExerciseIds(tpl: ProgramTemplate): string[] {
  return [...new Set(tpl.days.flatMap((d) => d.exercises.map((e) => catalogIdForSlug(e.exercise))))];
}

/** Build the days of a user program from a template (fresh ids, full configs). */
export function templateDays(
  tpl: ProgramTemplate,
  lang: Locale | string,
  known?: (exerciseId: string) => boolean,
): { days: ProgramDay[]; missing: string[] } {
  const missing: string[] = [];
  const days = tpl.days.map((d, di): ProgramDay => {
    const exercises = d.exercises
      .filter((e) => {
        const ok = !known || known(catalogIdForSlug(e.exercise));
        if (!ok) missing.push(catalogIdForSlug(e.exercise));
        return ok;
      })
      .map((e, ei) => ({
        id: newId(),
        exerciseId: catalogIdForSlug(e.exercise),
        position: ei,
        notes: e.notes ? tr(e.notes, lang) : '',
        config: sanitizeSetConfiguration(e.config),
        circuit: e.circuit ?? null,
      }));
    return { id: newId(), position: di, name: tr(d.name, lang), notes: '', exercises: normalizeCircuits(exercises) };
  });
  return { days, missing: [...new Set(missing)] };
}

/**
 * Turn a template into a new user program. Exercises not present in the local
 * catalog are skipped and reported (never replaced by invented ones).
 */
export function templateToProgramInput(
  tpl: ProgramTemplate,
  lang: Locale | string,
  known?: (exerciseId: string) => boolean,
): { input: ProgramInput; missing: string[] } {
  const { days, missing } = templateDays(tpl, lang, known);
  return {
    input: {
      templateId: tpl.id,
      templateVersion: tpl.version,
      name: tr(tpl.name, lang),
      description: tr(tpl.description, lang),
      goal: tpl.goal,
      level: tpl.level,
      weeks: tpl.weeks,
      weekPlan: tpl.weekPlan.map((w) => ({ ...w })),
      status: 'draft',
      notes: '',
      days,
    },
    missing,
  };
}

/** Structural signature used to detect near-duplicate templates in tests. */
export function templateSignature(tpl: ProgramTemplate): string {
  const ex = tpl.days.flatMap((d) => d.exercises.map((e) => e.exercise)).sort();
  return `${tpl.goal}|${tpl.days.length}|${ex.join(',')}`;
}
