import { useEffect, type ReactNode } from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';

/**
 * Jelly motion: squash on press, stretch and wobble back on release, like a
 * soft gummy. Springs are underdamped on purpose; everything is skipped when
 * "reduce motion" is on.
 */
const SQUASH = { damping: 14, stiffness: 520, mass: 0.6 };
const WOBBLE = { damping: 5.5, stiffness: 260, mass: 0.7 };

/** Web: keep the animated element on its own compositor layer (no pixel snapping). */
export const COMPOSITED: ViewStyle | null = Platform.OS === 'web' ? ({ willChange: 'transform' } as ViewStyle) : null;

export function useJelly(strength = 1) {
  const { reduceMotion } = useTheme();
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: sx.value }, { scaleY: sy.value }] }));
  const pressIn = () => {
    if (reduceMotion) return;
    sx.set(withSpring(1 + 0.05 * strength, SQUASH));
    sy.set(withSpring(1 - 0.09 * strength, SQUASH));
  };
  const pressOut = () => {
    if (reduceMotion) return;
    sx.set(withSequence(withTiming(1 - 0.05 * strength, { duration: 90 }), withSpring(1, WOBBLE)));
    sy.set(withSequence(withTiming(1 + 0.07 * strength, { duration: 90 }), withSpring(1, WOBBLE)));
  };
  /** A one-off wobble, e.g. when a value changes. */
  const wobble = (amount = 1) => {
    if (reduceMotion) return;
    sx.set(withSequence(withTiming(1 + 0.1 * amount, { duration: 80 }), withTiming(1 - 0.06 * amount, { duration: 90 }), withSpring(1, WOBBLE)));
    sy.set(withSequence(withTiming(1 - 0.1 * amount, { duration: 80 }), withTiming(1 + 0.08 * amount, { duration: 90 }), withSpring(1, WOBBLE)));
  };
  return { style, pressIn, pressOut, wobble };
}

/** Wobbles its children whenever `trigger` changes (skipped on first render). */
export function JellyOnChange({ trigger, amount = 1, style, children }: { trigger: unknown; amount?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const j = useJelly();
  const first = useSharedValue(true);
  useEffect(() => {
    if (first.value) {
      first.value = false;
      return;
    }
    j.wobble(amount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);
  return <Animated.View style={[COMPOSITED, style, j.style]}>{children}</Animated.View>;
}

/** Pops in with a gummy overshoot when mounted. */
export function JellyIn({ delay = 0, style, children }: { delay?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { reduceMotion } = useTheme();
  const s = useSharedValue(reduceMotion ? 1 : 0.6);
  const o = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    s.value = withDelay(delay, withSpring(1, WOBBLE));
    o.value = withDelay(delay, withTiming(1, { duration: 160 }));
  }, [delay, o, reduceMotion, s]);
  const a = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: s.value }] }));
  return <Animated.View style={[COMPOSITED, style, a]}>{children}</Animated.View>;
}
