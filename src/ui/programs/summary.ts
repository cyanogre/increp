import type { TFunction } from 'i18next';
import { generateWorkSets } from '@/domain/ladder';
import type { SetConfiguration } from '@/domain/types';
import type { Formatter } from '../format';

/** "6-7-8-9 reps · 2:00" style one-line summary of a ladder. */
export function ladderSummary(config: SetConfiguration, f: Formatter, t: TFunction): string {
  const work = generateWorkSets(config);
  const values = work.map((s) => s.reps);
  const isTime = config.tracking === 'time';
  const seq = values.length <= 6 ? values.join('-') : `${values[0]}→${values[values.length - 1]} (${values.length})`;
  const unit = isTime ? t('common.sec') : t('common.repsUnit');
  const rest = config.restSeconds > 0 ? ` · ${f.rest(config.restSeconds)}` : '';
  return `${seq} ${unit}${rest}`;
}
