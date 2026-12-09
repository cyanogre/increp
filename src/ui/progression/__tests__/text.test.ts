import { beforeAll, describe, expect, it } from 'vitest';
import { createInstance, type TFunction } from 'i18next';
import en from '@/i18n/en';
import es from '@/i18n/es';
import { defaultSetConfiguration } from '@/domain/ladder';
import { makeFormatter } from '@/ui/format';
import { changeLines, recommendationReason, recordValue } from '../text';

let tEs: TFunction;
let tEn: TFunction;

beforeAll(async () => {
  const a = createInstance();
  await a.init({ lng: 'es', resources: { es: { translation: es } }, interpolation: { escapeValue: false } });
  tEs = a.t;
  const b = createInstance();
  await b.init({ lng: 'en', resources: { en: { translation: en } }, interpolation: { escapeValue: false } });
  tEn = b.t;
});

describe('recommendation texts', () => {
  it('formats load reasons in the user unit', () => {
    const rec = { reason: { key: 'too_easy', params: { from: 20, to: 22.5 } } };
    expect(recommendationReason(rec, tEs, makeFormatter('es', 'kg', tEs))).toContain('de 20 kg a 22,5 kg');
    const lb = recommendationReason(rec, tEn, makeFormatter('en', 'lb', tEn));
    expect(lb).toContain('lb');
    expect(lb).not.toContain('kg');
  });

  it('formats rest reasons as rest durations', () => {
    const rec = { reason: { key: 'late_fatigue_rest', params: { from: 90, to: 120, last: 70 } } };
    const text = recommendationReason(rec, tEs, makeFormatter('es', 'kg', tEs));
    expect(text).toContain('90 s');
    expect(text).toContain('2:00');
  });

  it('shows from → to using the configuration, or the engine value when unset', () => {
    const f = makeFormatter('es', 'kg', tEs);
    const rec = { changes: { startLoad: 22.5 }, reason: { key: 'too_easy', params: { from: 20, to: 22.5 } } };
    const withLoad = defaultSetConfiguration({ startLoad: 21 });
    expect(changeLines(rec, withLoad, tEs, f)).toEqual(['Carga inicial: 21 kg → 22,5 kg']);
    const noLoad = defaultSetConfiguration({ startLoad: null });
    expect(changeLines(rec, noLoad, tEs, f)).toEqual(['Carga inicial: 20 kg → 22,5 kg']);
    expect(changeLines({ changes: {}, reason: { key: 'consolidate', params: {} } }, noLoad, tEs, f)).toEqual([]);
  });

  it('formats record values by type', () => {
    const f = makeFormatter('es', 'kg', tEs);
    expect(recordValue('max_load', 60, f)).toBe('60 kg');
    expect(recordValue('max_reps', 12, f)).toBe('12');
    expect(recordValue('max_duration', 75, f)).toBe('1:15');
  });
});
