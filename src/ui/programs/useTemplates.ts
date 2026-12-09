import { useMemo } from 'react';
import { OFFICIAL_TEMPLATES, templateDays } from '@/content/programs';
import { analyzeProgram } from '@/domain/analysis';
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
      const a = analyzeProgram(templateDays(template, lang).days, lookup, loadStepKg(prefs));
      return {
        template,
        minutes: Math.max(1, Math.round(a.averageSessionSeconds / 60)),
        equipment: a.equipment,
        compatible: available ? a.equipment.every((e) => available.has(e)) : null,
      };
    });
  }, [byId, prefs, profile, lang]);
}
