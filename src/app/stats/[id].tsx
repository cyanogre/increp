import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { TrendingDown, TrendingUp, MoveRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { bestRecords } from '@/data/repos/records';
import { exerciseSeries, trendSlope, type ExercisePoint } from '@/domain/stats';
import { exerciseName, useLibrary } from '@/state/library';
import { ExerciseImage } from '@/ui/components/ExerciseImage';
import { EmptyState } from '@/ui/components/Feedback';
import { Chip, ListRow } from '@/ui/components/Inputs';
import { Screen, Section, Surface } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { ChartCard } from '@/ui/charts/ChartCard';
import { LineChart } from '@/ui/charts/LineChart';
import { compactNumber } from '@/ui/charts/scale';
import type { ChartDatum } from '@/ui/charts/types';
import { useFormat } from '@/ui/format';
import { useDbQuery } from '@/ui/hooks/useDbQuery';
import { recordValue } from '@/ui/progression/text';
import { setsSummary } from '@/ui/progress/setsText';
import { useProgressData } from '@/ui/progress/useProgressData';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { space } from '@/ui/theme/tokens';

type Metric = 'topLoad' | 'e1rm' | 'bestReps' | 'totalReps' | 'volume';

/** Evolution of one exercise across completed sessions (recorded values). */
export default function ExerciseStatsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { palette } = useTheme();
  const f = useFormat();
  const byId = useLibrary((s) => s.byId);
  const data = useProgressData();
  const records = useDbQuery((db) => bestRecords(db, id), [id]);
  const sessions = useMemo(() => data.data?.sessions ?? [], [data.data]);
  const points = useMemo(() => exerciseSeries(sessions, id), [sessions, id]);
  const own = useMemo(() => sessions.filter((s) => s.exercises.some((e) => e.exerciseId === id)), [sessions, id]);
  const latest = own[0]?.exercises.find((e) => e.exerciseId === id);
  const timeBased = latest?.config.tracking === 'time';
  const hasLoad = points.some((p) => p.topLoad != null);
  const hasE1rm = points.some((p) => p.e1rm != null);
  const metrics: Metric[] = [...(hasLoad ? (['topLoad'] as Metric[]) : []), ...(hasE1rm ? (['e1rm'] as Metric[]) : []), 'bestReps', 'totalReps', ...(hasLoad ? (['volume'] as Metric[]) : [])];
  const [metric, setMetric] = useState<Metric | null>(null);
  const m: Metric = metric && metrics.includes(metric) ? metric : metrics[0];
  const name = latest?.exerciseName ?? exerciseName(byId.get(id), i18n.language, id);

  const value = (p: ExercisePoint): number | null => (m === 'topLoad' ? p.topLoad : m === 'e1rm' ? p.e1rm : m === 'bestReps' ? p.bestReps : m === 'totalReps' ? p.totalReps : p.volume || null);
  const fmt = (v: number) => (m === 'topLoad' || m === 'e1rm' ? f.weight(v) : m === 'volume' ? f.volume(v) : timeBased ? f.clock(v) : f.num(v, 0));
  const chart: ChartDatum[] = points.map((p) => {
    const v = value(p);
    return { key: p.sessionId, t: p.date, tick: f.dayMonth(p.date), label: f.date(p.date, 'long'), value: v, display: v == null ? '—' : fmt(v) };
  });
  const [selected, setSelected] = useState<number | null>(null);
  const withValue = chart.map((d, i) => (d.value != null ? i : -1)).filter((i) => i >= 0);
  const sel = selected != null && selected < chart.length ? selected : (withValue[withValue.length - 1] ?? 0);
  const recent = chart.slice(-8).map((d) => d.value).filter((v): v is number => v != null);
  const trend = trendText(recent, t);

  const metricLabel = (k: Metric) =>
    k === 'topLoad' ? t('progress.topLoad') : k === 'e1rm' ? t('progress.e1rm') : k === 'bestReps' ? (timeBased ? t('progress.bestTime') : t('progress.bestReps')) : k === 'totalReps' ? (timeBased ? t('progress.totalTime') : t('progress.totalReps')) : t('progress.volumeShort');

  if (data.data && points.length === 0) {
    return (
      <Screen back title={name}>
        <EmptyState title={t('progress.noExerciseData')} />
      </Screen>
    );
  }

  return (
    <Screen back title={name} subtitle={t('common.sessions', { count: points.length })} testID="stats-screen">
      <View style={styles.head}>
        <ExerciseImage exercise={byId.get(id)} size={64} />
        <View style={{ flex: 1 }}>
          <Txt variant="small" color="textSecondary">
            {t('progress.firstLast', { first: points[0] ? f.date(points[0].date, 'medium') : '—', last: points.length ? f.date(points[points.length - 1].date, 'medium') : '—' })}
          </Txt>
          <Txt variant="smallStrong" color="accentText" onPress={() => router.push({ pathname: '/exercise/[id]', params: { id } })}>
            {t('workout.viewExercise')}
          </Txt>
        </View>
      </View>

      <View style={{ marginTop: space.lg }}>
        <ChartCard
          title={metricLabel(m)}
          data={chart}
          selected={sel}
          note={m === 'e1rm' ? t('progress.e1rmNote') : undefined}
          testID="stats-chart"
          controls={
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs }}>
              {metrics.map((k) => (
                <Chip key={k} small label={metricLabel(k)} selected={k === m} onPress={() => setMetric(k)} testID={`metric-${k}`} />
              ))}
            </ScrollView>
          }
        >
          <LineChart
            data={chart}
            selected={sel}
            onSelect={setSelected}
            formatTick={(v) => (m === 'topLoad' || m === 'e1rm' || m === 'volume' ? compactNumber(f.weightValue(v), f.locale) : timeBased ? f.clock(v) : compactNumber(v, f.locale))}
            accessibilityLabel={`${metricLabel(m)}: ${chart[sel]?.display ?? ''}`}
          />
          {trend ? (
            <View style={styles.trend}>
              {trend.dir > 0 ? <TrendingUp size={16} color={palette.accentText} /> : trend.dir < 0 ? <TrendingDown size={16} color={palette.textSecondary} /> : <MoveRight size={16} color={palette.textSecondary} />}
              <Txt variant="small" color="textSecondary">
                {trend.text}
              </Txt>
            </View>
          ) : null}
        </ChartCard>
      </View>

      {records.data && records.data.length > 0 ? (
        <Section title={t('progress.records')}>
          <Surface padded={false}>
            {records.data
              .filter((r) => r.type !== 'session_volume')
              .map((r, i, arr) => (
                <ListRow
                  key={r.type}
                  title={`${t(`progress.recordTypes.${r.type}`)}${r.estimated ? ` · ${t('common.estimate')}` : ''}`}
                  subtitle={f.date(r.achievedAt, 'medium')}
                  value={recordValue(r.type, r.value, f)}
                  divider={i < arr.length - 1}
                  onPress={() => router.push({ pathname: '/session/[id]', params: { id: r.sessionId } })}
                />
              ))}
          </Surface>
        </Section>
      ) : null}

      <Section title={t('progress.sessionsTable')}>
        <Surface padded={false}>
          {own.map((s, i) => {
            const e = s.exercises.filter((x) => x.exerciseId === id);
            const text = e.map((x) => setsSummary(x.sets, x.config.tracking === 'time', f)).filter(Boolean).join(' / ');
            return (
              <ListRow
                key={s.id}
                title={f.date(s.startedAt, 'medium')}
                subtitle={text || t('summary.notDone')}
                chevron
                divider={i < own.length - 1}
                onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.id } })}
              />
            );
          })}
        </Surface>
      </Section>
    </Screen>
  );
}

/** Honest trend wording from the last sessions (needs ≥ 3 points). */
function trendText(values: number[], t: TFunction): { dir: number; text: string } | null {
  const slope = trendSlope(values);
  if (slope == null) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length || 1;
  const rel = slope / mean;
  if (rel > 0.005) return { dir: 1, text: t('progress.trendUp') };
  if (rel < -0.005) return { dir: -1, text: t('progress.trendDown') };
  return { dir: 0, text: t('progress.trendFlat') };
}


const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  trend: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
