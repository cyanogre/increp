/**
 * Locale- and unit-aware formatting. Loads are stored in kg and converted
 * only here, at display time.
 */
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { displayWeightValue, fromDisplayWeight, toDisplayWeight, type WeightUnit } from '@/domain/units';
import { useApp } from '@/state/app';

export interface Formatter {
  locale: string;
  unit: WeightUnit;
  num(v: number, maxDecimals?: number): string;
  /** "62,5 kg"; null → "—". */
  weight(kg: number | null | undefined): string;
  /** Display-unit number for steppers. */
  weightValue(kg: number): number;
  /** Display value → kg for storage. */
  toKg(display: number): number;
  volume(kgReps: number): string;
  /** Seconds → "1:30" / "1:02:03". */
  clock(seconds: number): string;
  /** Seconds → "45 min" / "1 h 05 min". */
  duration(seconds: number): string;
  /** Rest-style seconds: "90 s", "2:30". */
  rest(seconds: number): string;
  date(ts: number, style?: 'short' | 'medium' | 'long'): string;
  dayMonth(ts: number): string;
  weekday(ts: number): string;
  time(ts: number): string;
  relativeDay(ts: number, now?: number): string;
  percent(ratio: number): string;
}

export function makeFormatter(lang: string, unit: WeightUnit, t: (k: string) => string): Formatter {
  const locale = lang === 'en' ? 'en-GB' : 'es-ES';
  const nf = (d: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: d, minimumFractionDigits: 0 });
  const nf0 = nf(0);
  const nf1 = nf(1);
  const nf2 = nf(2);
  const pick = (d: number) => (d === 0 ? nf0 : d === 1 ? nf1 : d === 2 ? nf2 : nf(d));
  const pad = (n: number) => String(n).padStart(2, '0');
  const clock = (s: number) => {
    const total = Math.max(0, Math.round(s));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const sec = total % 60;
    return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
  };
  const startOf = (ts: number) => {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  return {
    locale,
    unit,
    num: (v, d = 1) => pick(d).format(v),
    weight: (kg) => (kg == null ? '—' : `${pick(unit === 'kg' ? 2 : 1).format(displayWeightValue(kg, unit))} ${unit}`),
    weightValue: (kg) => displayWeightValue(kg, unit),
    toKg: (v) => fromDisplayWeight(v, unit),
    volume: (v) => `${nf0.format(Math.round(toDisplayWeight(v, unit)))} ${unit}`,
    clock,
    duration: (s) => {
      if (s < 60) return `${Math.max(0, Math.round(s))} s`;
      const m = Math.round(s / 60);
      if (m < 60) return `${m} min`;
      return `${Math.floor(m / 60)} h ${pad(m % 60)} min`;
    },
    rest: (s) => (s < 120 ? `${Math.round(s)} s` : clock(s)),
    date: (ts, style = 'medium') =>
      new Intl.DateTimeFormat(locale, style === 'short' ? { day: 'numeric', month: 'numeric', year: '2-digit' } : style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' }).format(ts),
    dayMonth: (ts) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(ts),
    weekday: (ts) => new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(ts),
    time: (ts) => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(ts),
    relativeDay: (ts, now = Date.now()) => {
      const diff = Math.round((startOf(now) - startOf(ts)) / 86_400_000);
      if (diff === 0) return t('common.today');
      if (diff === 1) return t('common.yesterday');
      return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(ts);
    },
    percent: (r) => `${nf0.format(Math.round(r * 100))} %`,
  };
}

export function useFormat(): Formatter {
  const unit = useApp((s) => s.prefs.units);
  const { i18n, t } = useTranslation();
  const lang = i18n.language;
  return useMemo(() => makeFormatter(lang, unit, t), [lang, unit, t]);
}
