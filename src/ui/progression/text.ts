import type { TFunction } from 'i18next';
import type { Recommendation, RecordType, SetConfiguration } from '@/domain/types';
import type { Formatter } from '../format';

/** Fields the engine may change, in display order. */
export const RECOMMENDATION_FIELDS = ['startLoad', 'startReps', 'repIncrement', 'setCount', 'restSeconds'] as const;
export type RecommendationField = (typeof RECOMMENDATION_FIELDS)[number];

const LOAD_REASONS = new Set(['too_easy', 'two_successful', 'two_below_load']);
const REST_REASONS = new Set(['late_fatigue_rest']);

/** Reason text with loads and rests formatted in the user's units. */
export function recommendationReason(rec: Pick<Recommendation, 'reason'>, t: TFunction, f: Formatter): string {
  const { key, params } = rec.reason;
  const p: Record<string, string | number> = { ...params };
  if (LOAD_REASONS.has(key)) {
    if (typeof p.from === 'number') p.from = f.weight(p.from);
    if (typeof p.to === 'number') p.to = f.weight(p.to);
  } else if (REST_REASONS.has(key)) {
    if (typeof p.from === 'number') p.from = f.rest(p.from);
    if (typeof p.to === 'number') p.to = f.rest(p.to);
  }
  return t(`progression.reasons.${key}`, p);
}

/** Display value of one configuration field. */
export function fieldValue(field: RecommendationField, value: number | null | undefined, f: Formatter, timeBased = false): string {
  if (value == null) return '—';
  switch (field) {
    case 'startLoad':
      return f.weight(value);
    case 'restSeconds':
      return f.rest(value);
    case 'startReps':
    case 'repIncrement':
      return timeBased ? `${f.num(value, 0)} s` : f.num(value, 0);
    default:
      return f.num(value, 0);
  }
}

/**
 * "Start load: 60 kg → 62.5 kg" lines for every changed field. When the
 * configuration has no value (e.g. a load decided while training), the value
 * the engine reasoned from is used.
 */
export function changeLines(
  rec: Pick<Recommendation, 'changes' | 'reason'>,
  current: SetConfiguration | null,
  t: TFunction,
  f: Formatter,
): string[] {
  const timeBased = current?.tracking === 'time';
  const fields = RECOMMENDATION_FIELDS.filter((k) => rec.changes[k] !== undefined);
  const reasonFrom = typeof rec.reason.params.from === 'number' && fields.length === 1 ? rec.reason.params.from : null;
  return fields.map((field) => {
    const before = current?.[field] ?? reasonFrom;
    return t('progression.change', {
      field: t(`progression.fields.${field}`),
      from: fieldValue(field, before, f, timeBased),
      to: fieldValue(field, rec.changes[field], f, timeBased),
    });
  });
}

/** Display value of a personal record. */
export function recordValue(type: RecordType, value: number, f: Formatter): string {
  switch (type) {
    case 'max_load':
    case 'e1rm':
      return f.weight(value);
    case 'best_set_volume':
    case 'session_volume':
      return f.volume(value);
    case 'max_duration':
      return f.clock(value);
    default:
      return f.num(value, 0);
  }
}
