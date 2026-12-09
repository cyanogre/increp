import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { darkPalette, lightPalette, type Palette, type as baseType, type TypeVariant } from './tokens';

export interface Theme {
  scheme: 'dark' | 'light';
  palette: Palette;
  /** User text-size preference (multiplies the type scale). */
  scale: number;
  type: Record<TypeVariant, (typeof baseType)[TypeVariant]>;
  reduceMotion: boolean;
}

function buildTheme(scheme: 'dark' | 'light', scale: number, reduceMotion: boolean): Theme {
  const type = Object.fromEntries(
    Object.entries(baseType).map(([k, v]) => [
      k,
      { ...v, fontSize: Math.round(v.fontSize * scale), lineHeight: Math.round(v.lineHeight * scale) },
    ]),
  ) as Theme['type'];
  return { scheme, palette: scheme === 'dark' ? darkPalette : lightPalette, scale, type, reduceMotion };
}

const ThemeContext = createContext<Theme>(buildTheme('light', 1, false));

export function ThemeProvider({
  preference,
  textScale,
  reduceMotion,
  children,
}: {
  preference: 'system' | 'dark' | 'light';
  textScale: number;
  reduceMotion: boolean;
  children: ReactNode;
}) {
  const system = useColorScheme();
  // The system accessibility setting always wins; the in-app switch can only add to it.
  const systemReduceMotion = useReducedMotion();
  const scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const calm = reduceMotion || systemReduceMotion;
  const theme = useMemo(() => buildTheme(scheme, textScale, calm), [scheme, textScale, calm]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

export function usePalette(): Palette {
  return useContext(ThemeContext).palette;
}
