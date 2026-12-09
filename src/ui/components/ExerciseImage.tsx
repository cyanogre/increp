import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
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

/** True when the catalog has both frames of the movement (start and peak). */
export function hasMotion(images: Exercise['images'] | undefined): boolean {
  return !!images && !images.customUri && !!images.start && !!images.peak && !!EXERCISE_IMAGES[images.start] && !!EXERCISE_IMAGES[images.peak];
}

/** One rep: hold the start, ease into the peak, hold, ease back. */
const HOLD_MS = 650;
const MOVE_MS = 450;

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
  animate = false,
}: {
  exercise: Pick<Exercise, 'images'> | null | undefined;
  pose?: Pose;
  size?: number;
  width?: number | `${number}%`;
  height?: number;
  label?: string;
  style?: StyleProp<ViewStyle>;
  rounded?: boolean;
  /** Loop between the start and peak frames, like a short GIF of the movement. */
  animate?: boolean;
}) {
  const { palette, reduceMotion } = useTheme();
  const motion = animate && !reduceMotion && hasMotion(exercise?.images);
  const src = imageSource(exercise?.images, motion ? 'start' : pose);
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
      ) : null}
      {motion ? <PeakFrame source={imageSource(exercise?.images, 'peak')!} /> : null}
      {src ? null : (
        <Dumbbell size={Math.min(typeof h === 'number' ? h : 56, 56) * 0.42} color={palette.textTertiary} strokeWidth={1.5} />
      )}
    </View>
  );
}

/** The peak frame on top of the start frame, fading in and out in a loop. */
function PeakFrame({ source }: { source: number | { uri: string } }) {
  const opacity = useSharedValue(0);
  useEffect(() => {
    const ease = Easing.inOut(Easing.cubic);
    opacity.value = withRepeat(
      withSequence(withDelay(HOLD_MS, withTiming(1, { duration: MOVE_MS, easing: ease })), withDelay(HOLD_MS, withTiming(0, { duration: MOVE_MS, easing: ease }))),
      -1,
    );
    return () => cancelAnimation(opacity);
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <Image source={source} style={styles.fill} contentFit="contain" cachePolicy="memory-disk" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  fill: { width: '100%', height: '100%' },
});
