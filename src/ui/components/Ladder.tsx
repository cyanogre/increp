/**
 * The INCREP Ladder: each set is a step whose height follows its target
 * reps, so the ascending structure is visible at a glance. States:
 * pending, current, done, partial, skipped; modified/added markers.
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Check, Minus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { PlannedSet, SessionSet } from '@/domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { radius } from '../theme/tokens';
import { Txt } from './Text';

export type StepState = 'pending' | 'current' | 'done' | 'partial' | 'skipped';

export interface LadderStep {
  key: string;
  kind: 'warmup' | 'work';
  reps: number;
  actualReps?: number | null;
  loadLabel?: string | null;
  state: StepState;
  modified?: boolean;
  added?: boolean;
}

export interface LadderProps {
  steps: LadderStep[];
  height?: number;
  compact?: boolean;
  timeBased?: boolean;
  showLoads?: boolean;
  onPressStep?: (index: number) => void;
  /** Planning preview: pending steps are tinted so the shape reads clearly. */
  preview?: boolean;
  testID?: string;
}

const GAP = 4;

export function Ladder({ steps, height = 132, compact, timeBased, showLoads = true, onPressStep, preview, testID }: LadderProps) {
  const [width, setWidth] = useState(0);
  const { t } = useTranslation();
  const work = steps.filter((s) => s.kind === 'work');
  const ref = work.length ? work : steps;
  const minR = Math.min(...ref.map((s) => s.reps));
  const maxR = Math.max(...ref.map((s) => s.reps));
  const labelSpace = compact ? 16 : 24;
  const maxH = height - labelSpace - (showLoads && !compact ? 18 : 0);
  const minH = Math.max(18, maxH * 0.34);
  const stepH = (reps: number, kind: string) => {
    if (kind === 'warmup') return minH * 0.7;
    if (maxR === minR) return (minH + maxH) / 2;
    const r = Math.max(minR, Math.min(maxR, reps));
    return minH + ((r - minR) / (maxR - minR)) * (maxH - minH);
  };
  const n = Math.max(1, steps.length);
  const stepW = width ? Math.min(compact ? 40 : 64, (width - GAP * (n - 1)) / n) : 0;

  return (
    <View
      testID={testID}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.wrap, { height }]}
      accessibilityLabel={t('workout.exercises')}
    >
      {width > 0
        ? steps.map((s, i) => (
            <Step
              key={s.key}
              step={s}
              index={i}
              width={stepW}
              height={stepH(s.reps, s.kind)}
              compact={!!compact}
              timeBased={!!timeBased}
              showLoad={showLoads && !compact}
              preview={!!preview}
              onPress={onPressStep ? () => onPressStep(i) : undefined}
            />
          ))
        : null}
    </View>
  );
}

function Step({ step, index, width, height, compact, timeBased, showLoad, preview, onPress }: { step: LadderStep; index: number; width: number; height: number; compact: boolean; timeBased: boolean; showLoad: boolean; preview: boolean; onPress?: () => void }) {
  const { palette, reduceMotion } = useTheme();
  const { t } = useTranslation();
  const filled = step.state === 'done' || step.state === 'partial';
  const ratio = step.state === 'partial' && step.actualReps != null && step.reps > 0 ? Math.max(0.12, Math.min(1, step.actualReps / step.reps)) : 1;
  const fill = useSharedValue(filled ? ratio : 0);
  const lift = useSharedValue(step.state === 'current' ? 1 : 0);
  useEffect(() => {
    const target = filled ? ratio : 0;
    fill.value = reduceMotion ? target : withTiming(target, { duration: 240 });
  }, [filled, ratio, reduceMotion, fill]);
  useEffect(() => {
    const target = step.state === 'current' ? 1 : 0;
    lift.value = reduceMotion ? target : withSpring(target, { damping: 16, stiffness: 180 });
  }, [step.state, reduceMotion, lift]);
  const fillStyle = useAnimatedStyle(() => ({ height: `${fill.value * 100}%` }));
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value * 4 }] }));

  const isWarm = step.kind === 'warmup';
  const current = step.state === 'current';
  const skipped = step.state === 'skipped';
  const tinted = preview && step.state === 'pending';
  const borderColor = current
    ? palette.accent
    : skipped
      ? palette.line
      : filled
        ? palette.stepDone
        : tinted
          ? isWarm
            ? palette.lineStrong
            : palette.accentMuted
          : palette.stepPendingLine;
  const pendingBg = tinted ? (isWarm ? palette.surfaceAlt : palette.accentMuted) : palette.stepPending;
  const fillColor = step.state === 'partial' ? palette.stepPartial : palette.stepDone;
  const repsLabel = step.state === 'partial' && step.actualReps != null ? `${step.actualReps}/${step.reps}` : String(step.reps);
  const stateLabel = t(`workout.status${step.state === 'current' ? 'Current' : step.state.charAt(0).toUpperCase() + step.state.slice(1)}`);
  const a11y = `${isWarm ? t('sets.warmupLabel', { n: index + 1 }) : ''} ${timeBased ? t('common.seconds', { count: step.reps }) : t('common.reps', { count: step.reps })}${step.loadLabel ? `, ${step.loadLabel}` : ''}, ${stateLabel}`;

  const body = (
    <Animated.View style={[{ width, alignItems: 'center' }, liftStyle]}>
      <Txt
        variant={compact ? 'micro' : current ? 'heading' : 'smallStrong'}
        color={current ? 'accentText' : skipped ? 'textTertiary' : isWarm ? 'textSecondary' : 'text'}
        tabular
        numberOfLines={1}
        style={{ marginBottom: 3, textDecorationLine: skipped ? 'line-through' : 'none' }}
      >
        {repsLabel}
        {timeBased && !compact ? 's' : ''}
      </Txt>
      <View
        style={[
          styles.step,
          {
            width,
            height,
            borderColor,
            borderWidth: current ? 2 : 1,
            borderStyle: step.added ? 'dashed' : 'solid',
            backgroundColor: skipped ? palette.stepSkipped : pendingBg,
            opacity: isWarm && !filled && !current ? 0.75 : 1,
          },
        ]}
      >
        <Animated.View style={[styles.fill, { backgroundColor: fillColor }, fillStyle]} />
        {/* Wrapped in a View so web paints the icon above the absolutely positioned fill. */}
        {step.state === 'done' && !compact ? (
          <View>
            <Check size={Math.min(18, width * 0.45)} color={palette.onAccent} strokeWidth={3} />
          </View>
        ) : null}
        {skipped && !compact ? (
          <View>
            <Minus size={Math.min(16, width * 0.4)} color={palette.textTertiary} strokeWidth={2.5} />
          </View>
        ) : null}
        {step.modified ? <View style={[styles.dot, { backgroundColor: palette.info }]} /> : null}
      </View>
      {showLoad ? (
        <Txt variant="micro" color="textSecondary" numberOfLines={1} style={{ marginTop: 3 }}>
          {step.loadLabel ?? ' '}
        </Txt>
      ) : null}
    </Animated.View>
  );
  if (!onPress) return <View accessible accessibilityLabel={a11y}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} hitSlop={{ top: 8, bottom: 8 }}>
      {body}
    </Pressable>
  );
}

/** Steps from a planned ladder (builder / previews). */
export function stepsFromPlan(sets: PlannedSet[], loadLabel?: (kg: number | null) => string | null): LadderStep[] {
  return sets.map((s, i) => ({
    key: `${s.kind}-${s.index}-${i}`,
    kind: s.kind,
    reps: s.reps,
    loadLabel: loadLabel ? loadLabel(s.load) : null,
    state: 'pending',
    modified: s.overridden,
  }));
}

/** Steps from a live session exercise. `currentSetId` marks the active step. */
export function stepsFromSession(sets: SessionSet[], currentSetId: string | null, loadLabel?: (kg: number | null) => string | null): LadderStep[] {
  return sets.map((s) => ({
    key: s.id,
    kind: s.kind,
    reps: s.planned.reps,
    actualReps: s.actual.reps,
    loadLabel: loadLabel ? loadLabel(s.status === 'pending' ? s.planned.load : (s.actual.load ?? s.planned.load)) : null,
    state: s.id === currentSetId ? 'current' : s.status,
    modified: s.modified,
    added: s.added,
  }));
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP },
  step: { borderRadius: radius.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  dot: { position: 'absolute', top: 4, right: 4, width: 6, height: 6, borderRadius: 3 },
});
