/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeProgram, type ExerciseMeta } from '@/domain/analysis';
import { hasBlockingIssues, validateSetConfiguration } from '@/domain/ladder';
import { usesMachine } from '@/domain/taxonomy';
import {
  OFFICIAL_TEMPLATES,
  catalogIdForSlug,
  getTemplate,
  templateDays,
  templateSignature,
  templateToProgramInput,
} from '..';
import type { Localized } from '../types';

interface CatalogRow {
  sourceId: string;
  tracking: 'reps' | 'time';
  isUnilateral: boolean;
  equipment: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  forceType: string | null;
  bodyPart: string | null;
}

const CATALOG_PATH = path.resolve(import.meta.dirname, '../../../../assets/catalog/repdb.catalog');
const catalog: Map<string, CatalogRow> | null = fs.existsSync(CATALOG_PATH)
  ? new Map(
      (JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8')).exercises as CatalogRow[]).map((e) => [catalogIdForSlug(e.sourceId), e]),
    )
  : null;

function collectLocalized(value: unknown, out: Localized[] = []): Localized[] {
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    if (typeof v.es === 'string' && typeof v.en === 'string' && Object.keys(v).length === 2) out.push(v as unknown as Localized);
    else for (const child of Object.values(v)) collectLocalized(child, out);
  }
  return out;
}

describe('official program templates', () => {
  it('have unique ids and can be found by id', () => {
    const ids = OFFICIAL_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(getTemplate(id)?.id).toBe(id);
    expect(getTemplate('nope')).toBeUndefined();
  });

  it('cover every requested category', () => {
    const goals = new Set(OFFICIAL_TEMPLATES.map((t) => t.goal));
    for (const g of ['general', 'fat_loss', 'hypertrophy', 'strength', 'endurance', 'calisthenics']) expect(goals.has(g as never)).toBe(true);
    const days = new Set(OFFICIAL_TEMPLATES.map((t) => t.daysPerWeek));
    for (const d of [2, 3, 4, 5]) expect(days.has(d)).toBe(true);
    const tags = new Set(OFFICIAL_TEMPLATES.flatMap((t) => t.tags));
    for (const tag of ['full_body', 'upper_lower', 'ppl', 'short', 'home', 'dumbbells', 'no_equipment', 'calisthenics', 'beginner_friendly'])
      expect(tags.has(tag as never)).toBe(true);
    expect(OFFICIAL_TEMPLATES.some((t) => t.level === 'beginner')).toBe(true);
  });

  it('are structurally consistent', () => {
    for (const t of OFFICIAL_TEMPLATES) {
      expect(t.weekPlan, t.id).toHaveLength(t.weeks);
      expect(t.days, t.id).toHaveLength(t.daysPerWeek);
      for (const w of t.weekPlan) expect(Number.isInteger(w.loadPercent), t.id).toBe(true);
      for (const d of t.days) {
        expect(d.exercises.length, `${t.id}/${d.name.es}`).toBeGreaterThanOrEqual(3);
        expect(d.exercises.length, `${t.id}/${d.name.es}`).toBeLessThanOrEqual(8);
        for (const e of d.exercises) {
          // Templates never prescribe absolute loads: they are decided by the user.
          expect(e.config.startLoad ?? null, `${t.id}/${e.exercise}`).toBeNull();
        }
      }
    }
  });

  it('only contain valid ladder configurations', () => {
    for (const t of OFFICIAL_TEMPLATES) {
      for (const d of templateDays(t, 'es').days) {
        for (const pe of d.exercises) {
          const issues = validateSetConfiguration(pe.config);
          expect(hasBlockingIssues(issues), `${t.id}/${pe.exerciseId}: ${JSON.stringify(issues)}`).toBe(false);
        }
      }
    }
  });

  it('are fully translated (es/en)', () => {
    for (const t of OFFICIAL_TEMPLATES) {
      const texts = collectLocalized(t);
      expect(texts.length).toBeGreaterThanOrEqual(8);
      for (const x of texts) {
        expect(x.es.trim().length, `${t.id}: ${JSON.stringify(x)}`).toBeGreaterThan(0);
        expect(x.en.trim().length, `${t.id}: ${JSON.stringify(x)}`).toBeGreaterThan(0);
      }
    }
  });

  it('are not near-duplicates of each other', () => {
    const sigs = OFFICIAL_TEMPLATES.map(templateSignature);
    expect(new Set(sigs).size).toBe(sigs.length);
    const sets = OFFICIAL_TEMPLATES.map((t) => new Set(t.days.flatMap((d) => d.exercises.map((e) => e.exercise))));
    for (let i = 0; i < sets.length; i++)
      for (let j = i + 1; j < sets.length; j++) {
        const a = OFFICIAL_TEMPLATES[i];
        const b = OFFICIAL_TEMPLATES[j];
        if (a.goal !== b.goal || a.daysPerWeek !== b.daysPerWeek) continue;
        const inter = [...sets[i]].filter((x) => sets[j].has(x)).length;
        const union = new Set([...sets[i], ...sets[j]]).size;
        expect(inter / union, `${a.id} vs ${b.id}`).toBeLessThan(0.6);
      }
  });

  it('builds an independent program input with fresh ids', () => {
    const t = OFFICIAL_TEMPLATES[0];
    const a = templateToProgramInput(t, 'es').input;
    const b = templateToProgramInput(t, 'en').input;
    expect(a.templateId).toBe(t.id);
    expect(a.templateVersion).toBe(t.version);
    expect(a.name).toBe(t.name.es);
    expect(b.name).toBe(t.name.en);
    expect(a.days[0].id).not.toBe(b.days[0].id);
    expect(a.weekPlan).not.toBe(t.weekPlan);
    expect(a.days[0].exercises[0].exerciseId).toBe(catalogIdForSlug(t.days[0].exercises[0].exercise));
  });

  it('skips and reports exercises missing from the catalog', () => {
    const t = OFFICIAL_TEMPLATES[0];
    const missingId = catalogIdForSlug(t.days[0].exercises[0].exercise);
    const { input, missing } = templateToProgramInput(t, 'es', (id) => id !== missingId);
    expect(missing).toEqual([missingId]);
    expect(input.days[0].exercises.some((e) => e.exerciseId === missingId)).toBe(false);
  });

  describe.skipIf(!catalog)('against the generated RepDB catalog', () => {
    it('reference existing exercises with matching tracking mode', () => {
      for (const t of OFFICIAL_TEMPLATES)
        for (const d of t.days)
          for (const e of d.exercises) {
            const row = catalog!.get(catalogIdForSlug(e.exercise));
            expect(row, `${t.id}: ${e.exercise}`).toBeDefined();
            expect(e.config.tracking ?? 'reps', `${t.id}: ${e.exercise}`).toBe(row!.tracking);
          }
    });

    it('stay within the declared equipment and a sensible session length', () => {
      const lookup = (id: string): ExerciseMeta | undefined => {
        const r = catalog!.get(id);
        return r && { id, ...r };
      };
      const NO_EQUIPMENT = new Set<string>();
      const HOME_DB = new Set(['dumbbell', 'flat_bench']);
      for (const t of OFFICIAL_TEMPLATES) {
        const a = analyzeProgram(templateDays(t, 'es').days, lookup);
        if (t.tags.includes('no_equipment')) expect(a.equipment.filter((x) => !NO_EQUIPMENT.has(x)), t.id).toEqual([]);
        if (t.tags.includes('dumbbells')) expect(a.equipment.filter((x) => !HOME_DB.has(x)), t.id).toEqual([]);
        if (t.goal === 'fat_loss') expect(a.equipment.filter((x) => usesMachine([x])), `${t.id} uses no machines`).toEqual([]);
        if (t.tags.includes('calisthenics'))
          expect(a.equipment.filter((x) => !['pull_up_bar', 'dip_station'].includes(x)), t.id).toEqual([]);
        expect(a.imbalances, t.id).toEqual([]);
        const minutes = a.averageSessionSeconds / 60;
        expect(minutes, `${t.id} ~${minutes.toFixed(0)} min`).toBeGreaterThan(t.targetMinutes * 0.6);
        expect(minutes, `${t.id} ~${minutes.toFixed(0)} min`).toBeLessThan(t.targetMinutes * 1.4);
      }
    });
  });
});
