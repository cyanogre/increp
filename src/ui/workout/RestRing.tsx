import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Line } from 'react-native-svg';
import { Txt } from '../components/Text';
import { COMPOSITED, JellyOnChange } from '../motion/jelly';
import { useTheme } from '../theme/ThemeProvider';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 220;
const STROKE = 14;
const R = (SIZE - STROKE) / 2 - 10;
const C = 2 * Math.PI * R;

/**
 * Rest countdown dial: a draining persimmon arc over sixty second ticks, big
 * digits that bounce like jelly during the last five seconds, and a slow
 * breath while resting. Presentational; the parent owns the timer.
 */
export function RestRing({ remainingMs, totalMs, paused, label, a11yLabel }: { remainingMs: number; totalMs: number; paused: boolean; label: string; a11yLabel: string }) {
  const { palette, reduceMotion } = useTheme();
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const left = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const final = seconds <= 5 && seconds > 0;
  const color = final ? palette.danger : palette.accent;

  const offset = useSharedValue(C * (1 - left));
  useEffect(() => {
    offset.value = reduceMotion ? C * (1 - left) : withTiming(C * (1 - left), { duration: 450, easing: Easing.out(Easing.quad) });
  }, [left, offset, reduceMotion]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: offset.value }));

  const breath = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion || paused) {
      cancelAnimation(breath);
      breath.value = 0;
      return;
    }
    breath.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(breath);
  }, [breath, paused, reduceMotion]);
  const breathe = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.018 * breath.value }] }));

  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, '0');
  return (
    <Animated.View style={[styles.wrap, COMPOSITED, breathe]} accessible accessibilityRole="timer" accessibilityLabel={a11yLabel}>
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <G>
          {Array.from({ length: 60 }, (_, i) => {
            const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
            const major = i % 5 === 0;
            const r1 = SIZE / 2 - 4;
            const r2 = r1 - (major ? 7 : 4);
            return (
              <Line
                key={i}
                x1={SIZE / 2 + r1 * Math.cos(a)}
                y1={SIZE / 2 + r1 * Math.sin(a)}
                x2={SIZE / 2 + r2 * Math.cos(a)}
                y2={SIZE / 2 + r2 * Math.sin(a)}
                stroke={major ? palette.lineStrong : palette.line}
                strokeWidth={major ? 2 : 1.2}
                strokeLinecap="round"
              />
            );
          })}
        </G>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={palette.line} strokeWidth={STROKE} fill={palette.surfaceAlt} />
        <AnimatedCircle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${C} ${C}`}
          animatedProps={arc}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          opacity={paused ? 0.45 : 1}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Txt variant="label" color="textSecondary">
          {label}
        </Txt>
        <JellyOnChange trigger={final ? seconds : 'steady'} amount={1.4}>
          <Txt variant="hero" tabular style={[styles.digits, { color: final ? palette.danger : palette.text }]}>
            {mm}:{ss}
          </Txt>
        </JellyOnChange>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE, alignSelf: 'center' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 2 },
  digits: { fontSize: 52, lineHeight: 60, letterSpacing: -1 },
});
