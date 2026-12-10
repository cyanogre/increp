/**
 * INCREP design tokens.
 *
 * Visual language: a calm Japanese stationery feel. Warm unbleached paper
 * (kinari) and sumi ink instead of pure white and black, a persimmon (kaki)
 * accent reserved for "what to do now" and progress, indigo (ai) for
 * information, matcha for success and a crimson (beni) that stays distinct
 * from the accent for danger. Rounded type and soft corners; flat surfaces
 * separated by hairlines, no shadows. Every colour pair used for text meets
 * WCAG AA (4.5:1) on its background; large numerals meet AA-large at minimum.
 */

export interface Palette {
  bg: string;
  surface: string;
  /** Translucent paper behind text laid over illustrations (keeps AA contrast). */
  scrim: string;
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
  /** Pressed state of accent-filled controls. */
  accentPressed: string;
  warning: string;
  danger: string;
  info: string;
  success: string;
  /**
   * Backdrop behind RepDB illustrations. Their blue background is knocked out
   * at sync time (scripts/catalog/background.mjs), so this washi tone shows
   * through; it stays light in dark mode because the line art is dark.
   */
  mediaFrame: string;
  overlay: string;
  /** Sticker edge drawn around the mascot so it reads on any background. */
  sticker: string;
  // Ladder states
  stepPending: string;
  stepPendingLine: string;
  stepDone: string;
  stepPartial: string;
  stepSkipped: string;
  /**
   * Muscle heat: [0] is the neutral "no work" fill, [1..4] a validated
   * sequential persimmon ramp (monotone lightness, faintest step ≥ 2:1 vs
   * surface).
   */
  heat: [string, string, string, string, string];
  /** Single-series chart marks (bars, lines, dots); ≥ 3:1 vs surface. */
  chartMark: string;
  /** Rank belts of the training path (kyū → dan). */
  belts: Record<'white' | 'yellow' | 'orange' | 'green' | 'blue' | 'purple' | 'brown' | 'black', string>;
}

/** Sumi night: warm ink background, paper-coloured text. */
export const darkPalette: Palette = {
  bg: '#1C1815',
  surface: '#27211D',
  scrim: 'rgba(28,24,21,0.86)',
  surfaceAlt: '#211C19',
  surfacePressed: '#332B26',
  line: '#352D28',
  lineStrong: '#4A4038',
  text: '#F3EBDF',
  textSecondary: '#B8AA99',
  textTertiary: '#A69887',
  accent: '#F08F5A',
  onAccent: '#1C1815',
  accentText: '#F4A273',
  accentMuted: '#4A2C1E',
  accentPressed: '#D9784A',
  warning: '#E8C062',
  danger: '#F2858F',
  info: '#9CB9E6',
  success: '#A8C77F',
  mediaFrame: '#D9CDB8',
  overlay: 'rgba(10,8,7,0.72)',
  sticker: '#F3EADB',
  stepPending: '#27211D',
  stepPendingLine: '#7F7164',
  stepDone: '#F08F5A',
  stepPartial: '#AC5B31',
  stepSkipped: '#332B26',
  heat: ['#3A322C', '#824529', '#AC5B31', '#D8773F', '#F7A672'],
  chartMark: '#F08F5A',
  belts: { white: '#F3EADB', yellow: '#E8C062', orange: '#F08F5A', green: '#A8C77F', blue: '#9CB9E6', purple: '#B89BD6', brown: '#B07A55', black: '#0E0B09' },
};

/** Kinari paper: unbleached background, sumi-brown text. */
export const lightPalette: Palette = {
  bg: '#F6F0E4',
  surface: '#FFFCF6',
  scrim: 'rgba(255,252,246,0.9)',
  surfaceAlt: '#EFE7D8',
  surfacePressed: '#E8DECB',
  line: '#E7DDCB',
  lineStrong: '#D6C8B2',
  text: '#2E2520',
  textSecondary: '#69594D',
  textTertiary: '#74655A',
  accent: '#C24D25',
  onAccent: '#FFFFFF',
  accentText: '#B24A22',
  accentMuted: '#F8E1D3',
  accentPressed: '#A8401C',
  warning: '#8A5C00',
  danger: '#B0283F',
  info: '#2F5585',
  success: '#4E7330',
  mediaFrame: '#F2E9D8',
  overlay: 'rgba(46,37,32,0.42)',
  sticker: '#FFFFFF',
  stepPending: '#FFFCF6',
  stepPendingLine: '#9A8870',
  stepDone: '#C24D25',
  stepPartial: '#E9A27A',
  stepSkipped: '#EFE7D8',
  heat: ['#EDE4D4', '#E9A27A', '#D9774A', '#B95229', '#8A3615'],
  chartMark: '#C24D25',
  belts: { white: '#FFFDF8', yellow: '#E3B23C', orange: '#E07B39', green: '#5C8A3A', blue: '#3A64A8', purple: '#7A4FA0', brown: '#7A4A2A', black: '#1C1815' },
};

/** Lexend (SIL OFL 1.1): designed for reading speed; clear numbers at a glance mid-set. */
export const fonts = {
  display: 'Lexend_800ExtraBold',
  displaySemi: 'Lexend_700Bold',
  displayMedium: 'Lexend_600SemiBold',
  body: 'Lexend_400Regular',
  bodyMedium: 'Lexend_500Medium',
  bodySemi: 'Lexend_600SemiBold',
  bodyBold: 'Lexend_700Bold',
} as const;

/** Type scale (before the user's text-size preference is applied). */
export const type = {
  hero: { fontFamily: fonts.display, fontSize: 54, lineHeight: 60, letterSpacing: -1.5 },
  display: { fontFamily: fonts.display, fontSize: 28, lineHeight: 36, letterSpacing: -0.6 },
  title: { fontFamily: fonts.displaySemi, fontSize: 22, lineHeight: 30, letterSpacing: -0.4 },
  heading: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 24, letterSpacing: 0 },
  label: { fontFamily: fonts.displayMedium, fontSize: 13, lineHeight: 18, letterSpacing: 0.2 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: fonts.bodySemi, fontSize: 11, lineHeight: 15, letterSpacing: 0.2 },
  number: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28 },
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
  xs: 4,
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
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
