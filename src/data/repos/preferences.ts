/**
 * User preferences (UserPreferences entity), stored as key → JSON value so new
 * settings never need a schema migration. Unknown or invalid values fall back
 * to defaults.
 */
import { FOCUS_AREAS, type FocusArea } from '@/domain/focus';
import type { Sex } from '@/domain/body';
import type { Difficulty, ProgramGoal } from '@/domain/types';
import type { WeightUnit } from '@/domain/units';
import type { Db } from '../db';

export type ThemePreference = 'system' | 'dark' | 'light';
export type LocalePreference = 'system' | 'es' | 'en';
export type HomeSection = 'next' | 'program' | 'recommendations' | 'last' | 'summary' | 'upcoming' | 'free';
export type MetricKey = 'sessions' | 'sets' | 'reps' | 'volume' | 'duration' | 'records';

export const ALL_HOME_SECTIONS: HomeSection[] = ['next', 'program', 'recommendations', 'upcoming', 'last', 'summary', 'free'];
export const ALL_METRICS: MetricKey[] = ['sessions', 'sets', 'reps', 'volume', 'duration', 'records'];

export interface Preferences {
  locale: LocalePreference;
  units: WeightUnit;
  theme: ThemePreference;
  textScale: number;
  goal: ProgramGoal | null;
  experience: Difficulty | null;
  daysPerWeek: number | null;
  maxSessionMinutes: number | null;
  trainingStyle: string[];
  /** Up to two body areas to prioritise (empty: balanced). */
  focusAreas: FocusArea[];
  defaultRestSeconds: number;
  defaultStartReps: number;
  defaultRepIncrement: number;
  defaultSetCount: number;
  defaultTargetRir: number;
  /** Smallest load jump, in the current display unit. */
  loadStep: number;
  progressionEnabled: boolean;
  maxLastSetReps: number;
  sounds: boolean;
  /** Soft sounds on buttons, chips and switches (needs `sounds`). */
  uiSounds: boolean;
  haptics: boolean;
  restNotifications: boolean;
  keepAwake: boolean;
  reduceMotion: boolean;
  weekStartsOn: 0 | 1;
  homeSections: HomeSection[];
  visibleMetrics: MetricKey[];
  onboardingDone: boolean;
  /** Body profile: optional, stays on the device, used for estimates only. */
  sex: Sex | null;
  heightCm: number | null;
  /** Body weight, always in kg. */
  bodyWeightKg: number | null;
  birthYear: number | null;
}

export const DEFAULT_PREFERENCES: Preferences = {
  locale: 'system',
  units: 'kg',
  theme: 'system',
  textScale: 1,
  goal: null,
  experience: null,
  daysPerWeek: null,
  maxSessionMinutes: null,
  trainingStyle: [],
  focusAreas: [],
  defaultRestSeconds: 90,
  defaultStartReps: 5,
  defaultRepIncrement: 1,
  defaultSetCount: 4,
  defaultTargetRir: 2,
  loadStep: 2.5,
  progressionEnabled: true,
  maxLastSetReps: 25,
  sounds: true,
  uiSounds: true,
  haptics: true,
  restNotifications: false,
  keepAwake: true,
  reduceMotion: false,
  weekStartsOn: 1,
  homeSections: ['next', 'program', 'recommendations', 'upcoming', 'last', 'summary', 'free'],
  visibleMetrics: ['sessions', 'sets', 'volume', 'duration'],
  onboardingDone: false,
  sex: null,
  heightCm: null,
  bodyWeightKg: null,
  birthYear: null,
};

type Validator = (v: unknown) => boolean;
const oneOf = (...vals: unknown[]): Validator => (v) => vals.includes(v);
const num = (min: number, max: number): Validator => (v) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const boolean: Validator = (v) => typeof v === 'boolean';
const nullOr = (f: Validator): Validator => (v) => v === null || f(v);
const arrayOf = (f: Validator): Validator => (v) => Array.isArray(v) && v.every(f);

const VALIDATORS: Record<keyof Preferences, Validator> = {
  locale: oneOf('system', 'es', 'en'),
  units: oneOf('kg', 'lb'),
  theme: oneOf('system', 'dark', 'light'),
  textScale: num(0.85, 1.4),
  goal: nullOr(oneOf('general', 'fat_loss', 'hypertrophy', 'strength', 'endurance', 'calisthenics', 'mobility')),
  experience: nullOr(oneOf('beginner', 'intermediate', 'advanced')),
  daysPerWeek: nullOr(num(1, 7)),
  maxSessionMinutes: nullOr(num(10, 240)),
  trainingStyle: arrayOf((v) => typeof v === 'string'),
  focusAreas: (v) => Array.isArray(v) && v.length <= 2 && v.every((x) => (FOCUS_AREAS as readonly unknown[]).includes(x)),
  defaultRestSeconds: num(0, 900),
  defaultStartReps: num(1, 100),
  defaultRepIncrement: num(-10, 20),
  defaultSetCount: num(1, 12),
  defaultTargetRir: num(0, 6),
  loadStep: num(0.1, 25),
  progressionEnabled: boolean,
  maxLastSetReps: num(8, 100),
  sounds: boolean,
  uiSounds: boolean,
  haptics: boolean,
  restNotifications: boolean,
  keepAwake: boolean,
  reduceMotion: boolean,
  weekStartsOn: oneOf(0, 1),
  homeSections: arrayOf((v) => (ALL_HOME_SECTIONS as unknown[]).includes(v)),
  visibleMetrics: arrayOf((v) => (ALL_METRICS as unknown[]).includes(v)),
  onboardingDone: boolean,
  sex: nullOr(oneOf('male', 'female')),
  heightCm: nullOr(num(100, 250)),
  bodyWeightKg: nullOr(num(25, 350)),
  birthYear: nullOr(num(1900, 2100)),
};

export function validatePreference<K extends keyof Preferences>(key: K, value: unknown): value is Preferences[K] {
  return VALIDATORS[key]?.(value) ?? false;
}

export async function loadPreferences(db: Db): Promise<Preferences> {
  const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM user_preferences');
  const prefs: Preferences = { ...DEFAULT_PREFERENCES };
  for (const r of rows) {
    if (!(r.key in VALIDATORS)) continue;
    try {
      const v = JSON.parse(r.value);
      if (validatePreference(r.key as keyof Preferences, v)) (prefs as unknown as Record<string, unknown>)[r.key] = v;
    } catch {
      // ignore corrupted values: defaults apply
    }
  }
  return prefs;
}

export async function savePreferences(db: Db, patch: Partial<Preferences>, now = Date.now()): Promise<void> {
  await db.transaction(async (tx) => {
    for (const [k, v] of Object.entries(patch)) {
      if (!validatePreference(k as keyof Preferences, v)) throw new Error(`invalid_preference:${k}`);
      await tx.run(
        `INSERT INTO user_preferences (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [k, JSON.stringify(v), now],
      );
    }
  });
}
