/**
 * i18n setup. Spanish is the reference language; English mirrors every key
 * (enforced by a test). No UI string may be hardcoded in components.
 */
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import es from './es';
import en from './en';
import type { LocalePreference } from '@/data/repos/preferences';

export const SUPPORTED_LANGUAGES = ['es', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const resources = { es, en } as const;

/** Resolves the effective language from the preference and the device locales. */
export function resolveLanguage(pref: LocalePreference): Language {
  if (pref === 'es' || pref === 'en') return pref;
  try {
    for (const locale of Localization.getLocales()) {
      const code = locale.languageCode?.toLowerCase();
      if (code === 'es' || code === 'en') return code;
    }
  } catch {
    // Localization unavailable (tests / unusual platforms): fall through.
  }
  return 'es';
}

let initialized = false;

export function initI18n(pref: LocalePreference = 'system'): typeof i18next {
  const lng = resolveLanguage(pref);
  if (!initialized) {
    initialized = true;
    // i18next's default export is the shared instance used by react-i18next.
    // eslint-disable-next-line import/no-named-as-default-member
    void i18next.use(initReactI18next).init({
      resources: { es: { translation: es }, en: { translation: en } },
      lng,
      fallbackLng: 'es',
      interpolation: { escapeValue: false },
      returnNull: false,
      initAsync: false,
    });
  } else if (i18next.language !== lng) {
    // eslint-disable-next-line import/no-named-as-default-member
    void i18next.changeLanguage(lng);
  }
  return i18next;
}

export function currentLanguage(): Language {
  const lng = i18next.language;
  return lng === 'en' ? 'en' : 'es';
}

/** BCP-47 tag used for Intl formatting (numbers, dates). */
export function intlLocale(): string {
  return currentLanguage() === 'en' ? 'en-GB' : 'es-ES';
}

export default i18next;
