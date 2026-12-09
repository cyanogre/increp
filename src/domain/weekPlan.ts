/**
 * Week plan helpers (layer 3: program-level progression). A week modifier is
 * applied on top of every exercise of the program during that week.
 */
import type { WeekKind, WeekModifier } from './types';

const DEFAULTS: Record<WeekKind, Omit<WeekModifier, 'kind'>> = {
  base: { repsDelta: 0, setsDelta: 0, loadPercent: 100, rirDelta: 0 },
  build: { repsDelta: 0, setsDelta: 0, loadPercent: 100, rirDelta: -1 },
  peak: { repsDelta: -1, setsDelta: 0, loadPercent: 105, rirDelta: -1 },
  deload: { repsDelta: 0, setsDelta: -1, loadPercent: 90, rirDelta: 1 },
};

/** Default modifier for a kind of week. */
export function weekOfKind(kind: WeekKind): WeekModifier {
  return { kind, ...DEFAULTS[kind] };
}

export function isNeutralWeek(w: WeekModifier): boolean {
  return w.repsDelta === 0 && w.setsDelta === 0 && w.loadPercent === 100 && w.rirDelta === 0;
}

export type WeekPlanPreset = 'flat' | 'deloadLast' | 'blocks';

/** Week plan presets offered by the builder. */
export function weekPlanPreset(preset: WeekPlanPreset, weeks: number): WeekModifier[] {
  return Array.from({ length: Math.max(0, weeks) }, (_, i) => {
    if (preset === 'flat') return weekOfKind('base');
    if (preset === 'deloadLast') return weekOfKind(i === weeks - 1 && weeks > 2 ? 'deload' : 'base');
    // Blocks of 4: base, base, build, deload (a trailing partial block has no deload).
    const pos = i % 4;
    return weekOfKind(pos === 3 ? 'deload' : pos === 2 ? 'build' : 'base');
  });
}
