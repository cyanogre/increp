/**
 * The project's own illustrations (by the project owner), optimized by
 * `npm run brand:illustrations` into assets/illustrations/app/.
 */
import type { ImageSourcePropType } from 'react-native';

export const ART = {
  'empty-history': require('../../../assets/illustrations/app/empty-history.webp'),
  'empty-records': require('../../../assets/illustrations/app/empty-records.webp'),
  'empty-search': require('../../../assets/illustrations/app/empty-search.webp'),
  'focus-abs': require('../../../assets/illustrations/app/focus-abs.webp'),
  'focus-arms': require('../../../assets/illustrations/app/focus-arms.webp'),
  'focus-back': require('../../../assets/illustrations/app/focus-back.webp'),
  'focus-chest': require('../../../assets/illustrations/app/focus-chest.webp'),
  'focus-glutes': require('../../../assets/illustrations/app/focus-glutes.webp'),
  'focus-legs': require('../../../assets/illustrations/app/focus-legs.webp'),
  'goal-calisthenics': require('../../../assets/illustrations/app/goal-calisthenics.webp'),
  'goal-fat': require('../../../assets/illustrations/app/goal-fat.webp'),
  'goal-general': require('../../../assets/illustrations/app/goal-general.webp'),
  'goal-mobility': require('../../../assets/illustrations/app/goal-mobility.webp'),
  'goal-muscle': require('../../../assets/illustrations/app/goal-muscle.webp'),
  'goal-strength': require('../../../assets/illustrations/app/goal-strength.webp'),
  'program-gym': require('../../../assets/illustrations/app/program-gym.webp'),
  'program-home': require('../../../assets/illustrations/app/program-home.webp'),
  'program-outdoor': require('../../../assets/illustrations/app/program-outdoor.webp'),
} as const satisfies Record<string, ImageSourcePropType>;

export type ArtName = keyof typeof ART;

export const WALLPAPERS = {
  'exercises': { light: require('../../../assets/illustrations/app/bg-exercises.webp'), dark: require('../../../assets/illustrations/app/bg-exercises-dark.webp') },
  'free': { light: require('../../../assets/illustrations/app/bg-free.webp'), dark: require('../../../assets/illustrations/app/bg-free-dark.webp') },
  'programs': { light: require('../../../assets/illustrations/app/bg-programs.webp'), dark: require('../../../assets/illustrations/app/bg-programs-dark.webp') },
  'progress': { light: require('../../../assets/illustrations/app/bg-progress.webp'), dark: require('../../../assets/illustrations/app/bg-progress-dark.webp') },
  'rest': { light: require('../../../assets/illustrations/app/bg-rest.webp'), dark: require('../../../assets/illustrations/app/bg-rest-dark.webp') },
  'settings': { light: require('../../../assets/illustrations/app/bg-settings.webp'), dark: require('../../../assets/illustrations/app/bg-settings-dark.webp') },
  'start': { light: require('../../../assets/illustrations/app/bg-start.webp'), dark: require('../../../assets/illustrations/app/bg-start-dark.webp') },
  'summary': { light: require('../../../assets/illustrations/app/bg-summary.webp'), dark: require('../../../assets/illustrations/app/bg-summary-dark.webp') },
  'today': { light: require('../../../assets/illustrations/app/bg-today.webp'), dark: require('../../../assets/illustrations/app/bg-today-dark.webp') },
} as const satisfies Record<string, { light: ImageSourcePropType; dark: ImageSourcePropType }>;

export type WallpaperName = keyof typeof WALLPAPERS;
