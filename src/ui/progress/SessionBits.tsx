import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { WorkoutSession } from '@/domain/types';
import { sessionTotalReps, sessionVolume } from '@/domain/workout';
import { Section } from '../components/Layout';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';

/** 1–10 scale on one row; tapping the selected value clears it. */
export function RpeScale({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  const { palette } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.rpe} accessibilityRole="radiogroup" accessibilityLabel={t('workout.rpeQuestion')}>
      {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => {
        const selected = value === v;
        return (
          <Pressable
            key={v}
            onPress={() => onChange(v)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={String(v)}
            testID={`rpe-${v}`}
            style={({ pressed }) => [
              styles.rpeItem,
              {
                backgroundColor: selected ? palette.accent : pressed ? palette.surfacePressed : palette.surface,
                borderColor: selected ? palette.accent : palette.line,
              },
            ]}
          >
            <Txt variant="bodyStrong" tabular style={{ color: selected ? palette.onAccent : palette.text }}>
              {v}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Recorded totals vs the last equivalent session (same program day). */
export function SessionComparison({ current, previous }: { current: WorkoutSession; previous: WorkoutSession }) {
  const { t } = useTranslation();
  const f = useFormat();
  const { palette } = useTheme();
  const rows = useMemo(
    () => [
      { label: t('summary.reps'), now: sessionTotalReps(current), before: sessionTotalReps(previous), fmt: (v: number) => f.num(v, 0) },
      { label: t('summary.volume'), now: sessionVolume(current), before: sessionVolume(previous), fmt: (v: number) => f.volume(v) },
    ],
    [current, previous, f, t],
  );
  return (
    <Section
      title={t('summary.vsLast')}
      action={
        <Txt variant="micro" color="textSecondary">
          {f.date(previous.startedAt, 'medium')}
        </Txt>
      }
    >
      <View style={[styles.compare, { backgroundColor: palette.surface, borderColor: palette.line }]}>
        {rows
          .filter((r) => r.now > 0 || r.before > 0)
          .map((r) => {
            const diff = r.now - r.before;
            const pct = r.before > 0 ? Math.round((diff / r.before) * 100) : null;
            return (
              <View key={r.label} style={styles.compareRow}>
                <Txt variant="small" color="textSecondary" style={{ flex: 1 }}>
                  {r.label}
                </Txt>
                <Txt variant="small" color="textSecondary" tabular>
                  {r.fmt(r.before)} →{' '}
                </Txt>
                <Txt variant="bodyStrong" tabular>
                  {r.fmt(r.now)}
                </Txt>
                <Txt variant="smallStrong" tabular color={diff > 0 ? 'accentText' : 'textSecondary'} style={{ minWidth: 56, textAlign: 'right' }}>
                  {pct == null ? '' : `${pct > 0 ? '+' : ''}${pct} %`}
                </Txt>
              </View>
            );
          })}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  compare: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.sm },
  compareRow: { flexDirection: 'row', alignItems: 'center' },
  rpe: { flexDirection: 'row', gap: 4 },
  rpeItem: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
