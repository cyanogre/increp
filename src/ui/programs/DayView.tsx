import type { TFunction } from 'i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { analyzeDay } from '@/domain/analysis';
import type { ProgramDay, WeekModifier } from '@/domain/types';
import { isNeutralWeek } from '@/domain/weekPlan';
import { loadStepKg, useApp } from '@/state/app';
import { exerciseName, metaLookup, useLibrary } from '@/state/library';
import { ExerciseImage } from '../components/ExerciseImage';
import { Tag } from '../components/Feedback';
import { Surface } from '../components/Layout';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { ladderSummary } from './summary';
import type { ReactNode } from 'react';

/** Read-only view of a program day: exercises with their ladders. */
export function DayView({ day, index, current, footer, right }: { day: ProgramDay; index: number; current?: boolean; footer?: ReactNode; right?: ReactNode }) {
  const { t, i18n } = useTranslation();
  const { palette } = useTheme();
  const f = useFormat();
  const router = useRouter();
  const byId = useLibrary((s) => s.byId);
  const prefs = useApp((s) => s.prefs);
  const a = analyzeDay(day, metaLookup(byId), loadStepKg(prefs));
  return (
    <Surface style={current ? { borderColor: palette.accent, borderWidth: 1 } : undefined}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Txt variant="label" color="textSecondary">
            {t('common.day')} {index + 1}
          </Txt>
          <Txt variant="heading" numberOfLines={2}>
            {day.name}
          </Txt>
          <Txt variant="small" color="textSecondary">
            {t('common.exercises', { count: day.exercises.length })} · {t('common.sets', { count: a.setCount })} ·{' '}
            {t('common.approxMinutes', { count: Math.max(1, Math.round(a.estimatedSeconds / 60)) })}
          </Txt>
        </View>
        {right}
        {current ? <Tag label={t('programs.next')} tone="accent" /> : null}
      </View>
      {day.exercises.length === 0 ? (
        <Txt variant="small" color="textTertiary" style={{ marginTop: space.sm }}>
          {t('builder.emptyDay')}
        </Txt>
      ) : null}
      {day.exercises.map((pe, i) => {
        const ex = byId.get(pe.exerciseId);
        const firstOfCircuit = !!pe.circuit && day.exercises[i - 1]?.circuit !== pe.circuit;
        const lastOfCircuit = !!pe.circuit && day.exercises[i + 1]?.circuit !== pe.circuit;
        const members = pe.circuit ? day.exercises.filter((e) => e.circuit === pe.circuit) : [];
        return (
          <View key={pe.id}>
            {firstOfCircuit ? (
              <Txt variant="micro" color="info" style={styles.circuitLabel}>
                ↻ {t('circuit.label')} · {t('circuit.rounds', { count: Math.max(...members.map((e) => e.config.setCount)) })} · {t('circuit.restSummary', { short: f.clock(members[0].config.restSeconds), long: f.clock(members[members.length - 1].config.restSeconds) })}
              </Txt>
            ) : null}
          <Pressable
            onPress={() => ex && router.push({ pathname: '/exercise/[id]', params: { id: ex.id } })}
            style={({ pressed }) => [
              styles.exercise,
              { borderTopColor: palette.line },
              pe.circuit ? { borderLeftWidth: 3, borderLeftColor: palette.info, paddingLeft: space.sm } : null,
              pe.circuit && !firstOfCircuit ? { borderTopWidth: 0 } : null,
              pressed && { backgroundColor: palette.surfacePressed },
            ]}
            accessibilityRole="button"
          >
            <ExerciseImage exercise={ex} size={44} />
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong" numberOfLines={2} color={ex ? 'text' : 'textTertiary'}>
                {ex ? exerciseName(ex, i18n.language, pe.exerciseId) : t('programs.unknownExercise')}
              </Txt>
              <Txt variant="small" color="textSecondary" tabular>
                {ladderSummary(pe.config, f, t)}
              </Txt>
              {pe.notes ? (
                <Txt variant="micro" color="textTertiary" numberOfLines={2}>
                  {pe.notes}
                </Txt>
              ) : null}
            </View>
          </Pressable>
            {lastOfCircuit ? <View style={{ height: space.xs }} /> : null}
          </View>
        );
      })}
      {footer ? <View style={{ marginTop: space.md }}>{footer}</View> : null}
    </Surface>
  );
}

/** Compact horizontal strip with the kind of every week. */
export function WeekPlanStrip({ plan, current, onPress }: { plan: WeekModifier[]; current?: number; onPress?: (week: number) => void }) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const tone: Record<WeekModifier['kind'], string> = {
    base: palette.surfaceAlt,
    build: palette.accentMuted,
    peak: palette.accent,
    deload: palette.bg,
  };
  return (
    <View>
      <View style={styles.strip}>
        {plan.map((w, i) => (
          <Pressable
            key={i}
            disabled={!onPress}
            onPress={() => onPress?.(i + 1)}
            accessibilityLabel={`${t('common.week')} ${i + 1}: ${t(`programs.weekKind.${w.kind}`)}`}
            style={[
              styles.week,
              { backgroundColor: tone[w.kind], borderColor: current === i + 1 ? palette.text : w.kind === 'deload' ? palette.lineStrong : 'transparent' },
            ]}
          >
            <Txt variant="micro" color={w.kind === 'peak' ? 'onAccent' : 'text'} tabular>
              {i + 1}
            </Txt>
          </Pressable>
        ))}
      </View>
      <View style={styles.legend}>
        {(['base', 'build', 'peak', 'deload'] as const)
          .filter((k) => plan.some((w) => w.kind === k))
          .map((k) => (
            <View key={k} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: tone[k], borderColor: palette.lineStrong, borderWidth: k === 'deload' ? 1 : 0 }]} />
              <Txt variant="micro" color="textSecondary">
                {t(`programs.weekKind.${k}`)}
              </Txt>
            </View>
          ))}
      </View>
    </View>
  );
}

export function weekModifierText(t: TFunction, w: WeekModifier): string {
  if (isNeutralWeek(w)) return t('programs.weekNeutral');
  const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
  return t('programs.weekModifier', { reps: sign(w.repsDelta), sets: sign(w.setsDelta), load: w.loadPercent, rir: sign(w.rirDelta) });
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', marginBottom: space.sm },
  exercise: { flexDirection: 'row', gap: space.md, alignItems: 'center', paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  circuitLabel: { paddingTop: space.sm, borderTopWidth: 0 },
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  week: { minWidth: 30, height: 30, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
});
