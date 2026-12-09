/**
 * INCREP design tokens.
 *
 * Visual language: a training instrument, not a social feed. Flat surfaces
 * separated by hairlines, condensed numerals, one acid accent reserved for
 * "what to do now" and progress. Corners are small and consistent; shadows are
 * not used. Every colour pair used for text meets WCAG AA (4.5:1) on its
 * background; large numerals meet AA-large at minimum.
 */

export interface Palette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  surfacePressed: string;
  line: string;
  lineStrong: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  /** Text/icon colour drawn ON the accent. */
  onAccent: string;
  /** Accent used for text or thin strokes on `bg` (contrast-safe). */
  accentText: string;
  accentMuted: string;
  warning: string;
  danger: string;
  info: string;
  success: string;
  /** Illustrations background frame (RepDB art has a light backdrop). */
  mediaFrame: string;
  overlay: string;
  // Ladder states
  stepPending: string;
  stepPendingLine: string;
  stepDone: string;
  stepPartial: string;
  stepSkipped: string;
  /**
   * Muscle heat: [0] is the neutral "no work" fill, [1..4] a validated
   * sequential ramp (monotone lightness, faintest step ≥ 2:1 vs surface).
   */
  heat: [string, string, string, string, string];
  /** Single-series chart marks (bars, lines, dots); ≥ 3:1 vs surface. */
  chartMark: string;
}

export const darkPalette: Palette = {
  bg: '#101210',
  surface: '#1B201C',
  surfaceAlt: '#151916',
  surfacePressed: '#252B26',
  line: '#262C27',
  lineStrong: '#343B35',
  text: '#F4F5F2',
  textSecondary: '#929B91',
  textTertiary: '#838B82',
  accent: '#C5FA49',
  onAccent: '#101210',
  accentText: '#C5FA49',
  accentMuted: '#3A4A1A',
  warning: '#F2C14E',
  danger: '#FF6B5E',
  info: '#8EC5FF',
  success: '#C5FA49',
  mediaFrame: '#DCEFF7',
  overlay: 'rgba(5,6,5,0.72)',
  stepPending: '#1B201C',
  stepPendingLine: '#3A423B',
  stepDone: '#C5FA49',
  stepPartial: '#8FB835',
  stepSkipped: '#2A302B',
  heat: ['#252B26', '#55742A', '#7DA62E', '#A5D63B', '#C5FA49'],
  chartMark: '#C5FA49',
};

export const lightPalette: Palette = {
  bg: '#F4F5F2',
  surface: '#FFFFFF',
  surfaceAlt: '#EAEDE7',
  surfacePressed: '#E1E5DD',
  line: '#DDE1D9',
  lineStrong: '#C6CCC3',
  text: '#101210',
  textSecondary: '#535B52',
  textTertiary: '#666D65',
  accent: '#C5FA49',
  onAccent: '#101210',
  accentText: '#4B6B00',
  accentMuted: '#E6F7C2',
  warning: '#855B00',
  danger: '#C2321F',
  info: '#1F5FA8',
  success: '#4B6B00',
  mediaFrame: '#DCEFF7',
  overlay: 'rgba(16,18,16,0.45)',
  stepPending: '#FFFFFF',
  stepPendingLine: '#B9C0B6',
  stepDone: '#9BD12A',
  stepPartial: '#C9E58A',
  stepSkipped: '#E4E8E1',
  heat: ['#E4E8E1', '#8DB935', '#6A951C', '#4A6E0F', '#2E4806'],
  chartMark: '#4B6B00',
};

export const fonts = {
  display: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  displayMedium: 'BarlowCondensed_500Medium',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

/** Type scale (before the user's text-size preference is applied). */
export const type = {
  hero: { fontFamily: fonts.display, fontSize: 64, lineHeight: 64, letterSpacing: -0.5 },
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, letterSpacing: -0.2 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.2 },
  heading: { fontFamily: fonts.displaySemi, fontSize: 20, lineHeight: 24, letterSpacing: 0.4 },
  label: { fontFamily: fonts.displaySemi, fontSize: 13, lineHeight: 16, letterSpacing: 1.4 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  number: { fontFamily: fonts.display, fontSize: 22, lineHeight: 24 },
} as const;

export type TypeVariant = keyof typeof type;

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
} as const;

export const radius = {
  xs: 2,
  sm: 4,
  md: 8,
  lg: 12,
  pill: 999,
} as const;

/** Minimum touch target (Apple HIG 44pt, Material 48dp). */
export const touch = {
  min: 44,
  large: 56,
  xl: 72,
} as const;

export const motion = {
  fast: 120,
  base: 180,
  slow: 260,
} as const;

export const layout = {
  screenPadding: 16,
  maxContentWidth: 680,
  hairline: 1,
} as const;
