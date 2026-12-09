import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '../theme/ThemeProvider';
import { ART, WALLPAPERS, type ArtName, type WallpaperName } from './registry';

/** Animated mascot illustration. Decorative; frozen when reduce motion is on. */
export function Illustration({ name, size = 160, style }: { name: ArtName; size?: number; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useTheme();
  return (
    <View style={[{ width: size, height: size }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={ART[name]} style={StyleSheet.absoluteFill} contentFit="contain" autoplay={!reduceMotion} cachePolicy="memory-disk" />
    </View>
  );
}

/**
 * Card with a wallpaper behind its content. The art sits on the right and the
 * left is kept clear, so text placed there stays readable; a soft wash from
 * the card colour guarantees contrast in both themes.
 */
export function Wallpaper({ name, children, style, minHeight }: { name: WallpaperName; children?: ReactNode; style?: StyleProp<ViewStyle>; minHeight?: number }) {
  const { scheme, palette } = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: palette.surface, borderColor: palette.line, minHeight }, style]}>
      <Image source={WALLPAPERS[name][scheme]} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right center" cachePolicy="memory-disk" accessible={false} />
      <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: `linear-gradient(90deg, ${palette.surface} 0%, ${palette.surface}E6 38%, ${palette.surface}00 75%)` }]} pointerEvents="none" />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', borderRadius: 18, borderWidth: StyleSheet.hairlineWidth },
});

/** Full-width decorative strip of a wallpaper (no text on top). */
export function Banner({ name, height = 120, style }: { name: WallpaperName; height?: number; style?: StyleProp<ViewStyle> }) {
  const { scheme, palette } = useTheme();
  return (
    <View style={[styles.wrap, { height, borderColor: palette.line, backgroundColor: palette.surfaceAlt }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={WALLPAPERS[name][scheme]} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right center" cachePolicy="memory-disk" />
    </View>
  );
}
