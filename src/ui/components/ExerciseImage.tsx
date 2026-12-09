import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Dumbbell } from 'lucide-react-native';
import { EXERCISE_IMAGES } from '@/catalog/generated';
import type { Exercise } from '@/domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { radius } from '../theme/tokens';

export type Pose = 'start' | 'peak' | 'main';

export function imageSource(images: Exercise['images'] | undefined, pose: Pose = 'start'): number | { uri: string } | null {
  if (!images) return null;
  if (images.customUri) return { uri: images.customUri };
  const key = images[pose] ?? images.main ?? images.start ?? images.peak;
  if (!key) return null;
  return EXERCISE_IMAGES[key] ?? null;
}

/**
 * Exercise illustration inside a light frame (RepDB art is drawn on a light
 * backdrop). Shows a neutral placeholder when no image exists — never a
 * made-up picture.
 */
export function ExerciseImage({
  exercise,
  pose = 'start',
  size = 56,
  width,
  height,
  label,
  style,
  rounded = true,
}: {
  exercise: Pick<Exercise, 'images'> | null | undefined;
  pose?: Pose;
  size?: number;
  width?: number | `${number}%`;
  height?: number;
  label?: string;
  style?: StyleProp<ViewStyle>;
  rounded?: boolean;
}) {
  const { palette } = useTheme();
  const src = imageSource(exercise?.images, pose);
  const w = width ?? size;
  const h = height ?? size;
  return (
    <View
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      style={[
        styles.frame,
        { width: w, height: h, borderRadius: rounded ? radius.md : 0, backgroundColor: src ? palette.mediaFrame : palette.surfaceAlt, borderColor: palette.line },
        style,
      ]}
    >
      {src ? (
        <Image source={src} style={styles.fill} contentFit="contain" transition={120} cachePolicy="memory-disk" />
      ) : (
        <Dumbbell size={Math.min(typeof h === 'number' ? h : 56, 56) * 0.42} color={palette.textTertiary} strokeWidth={1.5} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  fill: { width: '100%', height: '100%' },
});
