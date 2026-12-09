import { useMemo } from 'react';
import { OFFICIAL_TEMPLATES, templateDays } from '@/content/programs';
import { analyzeProgram } from '@/domain/analysis';
import { bodyOf, plannedSessionKcal } from '@/domain/body';
import { loadStepKg, useActiveProfile, useApp } from '@/state/app';
import { metaLookup, useLibrary } from '@/state/library';
import type { TemplateInfo } from './cards';

/** Official templates with their computed session length and equipment. */
export function useTemplateInfos(lang: string): TemplateInfo[] {
  const byId = useLibrary((s) => s.byId);
  const prefs = useApp((s) => s.prefs);
  const profile = useActiveProfile();
  return useMemo(() => {
    const lookup = metaLookup(byId);
    const available = profile ? new Set(profile.equipment) : null;
    return OFFICIAL_TEMPLATES.map((template) => {
      const days = templateDays(template, lang).days;
      const a = analyzeProgram(days, lookup, loadStepKg(prefs));
      const minutes = Math.max(1, Math.round(a.averageSessionSeconds / 60));
      const sets = days.flatMap((d) => d.exercises.map((x) => ({ met: byId.get(x.exerciseId)?.met ?? null, sets: x.config.setCount })));
      return {
        template,
        minutes,
        kcal: plannedSessionKcal(sets, minutes, bodyOf(prefs)),
        equipment: a.equipment,
        compatible: available ? a.equipment.every((e) => available.has(e)) : null,
        groupShare: shareOf(a.weeklyGroupSets),
      };
    });
  }, [byId, prefs, profile, lang]);
}

function shareOf(sets: Partial<Record<string, number>>): Record<string, number> {
  const total = Object.values(sets).reduce<number>((s, v) => s + (v ?? 0), 0);
  const out: Record<string, number> = {};
  if (total > 0) for (const [g, v] of Object.entries(sets)) out[g] = (v ?? 0) / total;
  return out;
}
