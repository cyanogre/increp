import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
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

const ThemeContext = createContext<Theme>(buildTheme('dark', 1, false));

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
  const scheme = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  const theme = useMemo(() => buildTheme(scheme, textScale, reduceMotion), [scheme, textScale, reduceMotion]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

export function usePalette(): Palette {
  return useContext(ThemeContext).palette;
}
