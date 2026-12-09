import { useMemo, useState } from 'react';
import { bodyOf, sessionKcal, sessionKcalInput } from '@/domain/body';
import { activeElapsedMs } from '@/domain/workout';
import { ScrollView, StyleSheet, View } from 'react-native';
import { CalendarRange } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  addDays,
  bucketFor,
  bucketSeries,
  effortSeries,
  groupFrequency,
  groupWorkload,
  inRange,
  muscleWorkload,
  periodRange,
  programAdherence,
  startOfDay,
  sumTotals,
  type Bucket,
  type PeriodKey,
} from '@/domain/stats';
import type { MuscleGroup } from '@/domain/taxonomy';
import type { Program, WorkoutSession } from '@/domain/types';
import { useApp } from '@/state/app';
import { metaLookup, useLibrary } from '@/state/library';
import { BodyMap } from '../components/BodyMap';
import { Button } from '../components/Button';
import { EmptyState, ProgressBar, Sheet } from '../components/Feedback';
import { Chip, Segmented } from '../components/Inputs';
import { Section, Surface } from '../components/Layout';
import { StatGrid, StatTile } from '../components/StatTile';
import { Txt } from '../components/Text';
import { ChartCard } from '../charts/ChartCard';
import { ColumnChart } from '../charts/ColumnChart';
import { LineChart } from '../charts/LineChart';
import { compactNumber } from '../charts/scale';
import type { ChartDatum } from '../charts/types';
import { useFormat, type Formatter } from '../format';
import { space } from '../theme/tokens';
import { GroupBars, HeatLegend } from './GroupBars';
import { MonthCalendar, type DayRange } from './MonthCalendar';

type Metric = 'volume' | 'sets' | 'sessions' | 'duration';

/**
 * Overview for a period: totals, activity per day/week/month, muscle
 * distribution (heat map + group sets), perceived effort and adherence.
 * Every figure comes from recorded sets; estimates are labelled.
 */
export function OverviewTab({ sessions, program, now }: { sessions: WorkoutSession[]; program: Program | null; now: number }) {
  const visibleMetrics = useApp((st) => st.prefs.visibleMetrics);
  const { t } = useTranslation();
  const f = useFormat();
  const byId = useLibrary((s) => s.byId);
  const [period, setPeriod] = useState<PeriodKey>('month');
  const [custom, setCustom] = useState<DayRange | null>(null);
  const [picking, setPicking] = useState(false);
  const range = period === 'custom' && custom ? { from: startOfDay(custom.from), to: startOfDay(custom.to) + 86_399_999 } : periodRange(period === 'custom' ? 'month' : period, now);
  const scoped = useMemo(() => inRange(sessions, range.from, range.to), [sessions, range.from, range.to]);
  const totals = useMemo(() => sumTotals(scoped), [scoped]);
  const lookup = useMemo(() => metaLookup(byId), [byId]);
  const prefs = useApp((st) => st.prefs);
  const kcal = useMemo(() => {
    const body = bodyOf(prefs);
    let sum: number | null = null;
    for (const s of scoped) {
      const v = sessionKcal(sessionKcalInput(s, activeElapsedMs(s, s.endedAt ?? s.updatedAt) / 1000, (id) => byId.get(id)?.met ?? null), body);
      if (v != null) sum = (sum ?? 0) + v;
    }
    return sum;
  }, [scoped, byId, prefs]);

  const periods: { key: PeriodKey; label: string }[] = [
    { key: 'week', label: t('progress.period.week') },
    { key: 'month', label: t('progress.period.month') },
    { key: 'quarter', label: t('progress.period.quarter') },
    { key: 'year', label: t('progress.period.year') },
    {
      key: 'custom',
      label: period === 'custom' && custom ? `${f.dayMonth(custom.from)} – ${f.dayMonth(custom.to)}` : t('progress.period.custom'),
    },
  ];

  return (
    <View style={{ gap: space.lg }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={{ marginHorizontal: -space.lg }}>
        {periods.map((p) => (
          <Chip
            key={p.key}
            label={p.label}
            icon={p.key === 'custom' ? CalendarRange : undefined}
            selected={period === p.key}
            onPress={() => (p.key === 'custom' ? setPicking(true) : setPeriod(p.key))}
            testID={`period-${p.key}`}
          />
        ))}
      </ScrollView>

      {scoped.length === 0 ? (
        <EmptyState art="empty-history" title={t('progress.noData')} body={t('progress.noDataBody')} />
      ) : (
        <>
          <StatGrid>
            {TILE_METRICS.filter((k) => visibleMetrics.includes(k)).map((k) => (
              <StatTile
                key={k}
                label={t(`progress.metrics.${k}`)}
                value={
                  k === 'volume'
                    ? totals.volume > 0
                      ? f.volume(totals.volume)
                      : '—'
                    : k === 'duration'
                      ? f.duration(totals.durationMs / 1000)
                      : f.num(totals[k], 0)
                }
              />
            ))}
            {kcal != null ? <StatTile label={t('body.weekKcal')} value={t('body.kcalValue', { value: f.num(Math.round(kcal), 0) })} testID="progress-kcal" /> : null}
          </StatGrid>

          <ActivityChart sessions={scoped} from={range.from} to={range.to} f={f} />

          <MuscleSection sessions={scoped} lookup={lookup} from={range.from} to={range.to} />

          <EffortSection sessions={scoped} f={f} />

          {program ? <AdherenceSection sessions={sessions} program={program} from={range.from} to={range.to} /> : null}
        </>
      )}

      <RangeSheet
        visible={picking}
        initial={custom}
        now={now}
        onClose={() => setPicking(false)}
        onApply={(r) => {
          setCustom(r);
          setPeriod('custom');
          setPicking(false);
        }}
      />
    </View>
  );
}

function bucketLabel(start: number, bucket: Bucket, f: Formatter, t: TFunction): { tick: string; label: string } {
  if (bucket === 'day') return { tick: f.weekday(start).replace('.', '').slice(0, 2), label: f.date(start, 'long') };
  if (bucket === 'week') return { tick: f.dayMonth(start), label: t('progress.weekOf', { date: f.dayMonth(start) }) };
  const month = new Intl.DateTimeFormat(f.locale, { month: 'short' }).format(start).replace('.', '');
  return { tick: month, label: new Intl.DateTimeFormat(f.locale, { month: 'long', year: 'numeric' }).format(start) };
}

function ActivityChart({ sessions, from, to, f }: { sessions: WorkoutSession[]; from: number; to: number; f: Formatter }) {
  const { t } = useTranslation();
  const [metric, setMetric] = useState<Metric>('sets');
  const bucket = bucketFor(from, to);
  const series = useMemo(() => bucketSeries(sessions, from, to, bucket), [sessions, from, to, bucket]);
  const data: ChartDatum[] = series.map((p) => {
    const value = metric === 'volume' ? p.volume : metric === 'sets' ? p.sets : metric === 'sessions' ? p.sessions : Math.round(p.durationMs / 60000);
    const display = metric === 'volume' ? f.volume(value) : metric === 'duration' ? t('common.minutes', { count: value }) : f.num(value, 0);
    return { key: String(p.start), ...bucketLabel(p.start, bucket, f, t), value, display };
  });
  const [selected, setSelected] = useState<number | null>(null);
  const sel = selected != null && selected < data.length ? selected : data.length - 1;
  const title = t(`progress.per.${bucket}`);
  return (
    <ChartCard
      title={title}
      data={data}
      selected={sel}
      testID="chart-activity"
      controls={
        <Segmented
          options={[
            { value: 'sets', label: t('progress.metrics.sets') },
            { value: 'volume', label: t('progress.metrics.volume') },
            { value: 'sessions', label: t('progress.metrics.sessions') },
            { value: 'duration', label: t('progress.metrics.duration') },
          ]}
          value={metric}
          onChange={(m) => setMetric(m)}
        />
      }
    >
      <ColumnChart
        data={data}
        selected={sel}
        onSelect={setSelected}
        formatTick={(v) => compactNumber(metric === 'volume' ? f.weightValue(v) : v, f.locale)}
        accessibilityLabel={`${title}: ${data[sel]?.label ?? ''} ${data[sel]?.display ?? ''}`}
      />
    </ChartCard>
  );
}

function MuscleSection({ sessions, lookup, from, to }: { sessions: WorkoutSession[]; lookup: ReturnType<typeof metaLookup>; from: number; to: number }) {
  const { t } = useTranslation();
  const f = useFormat();
  const [selected, setSelected] = useState<string | null>(null);
  const muscles = useMemo(() => muscleWorkload(sessions, lookup), [sessions, lookup]);
  const groups = useMemo(() => groupWorkload(sessions, lookup), [sessions, lookup]);
  const freq = useMemo(() => groupFrequency(sessions, lookup, from, to), [sessions, lookup, from, to]);
  const weeks = Math.max(1, (to - from) / (7 * 86_400_000));
  const max = Math.max(1, ...Object.values(muscles));
  const heat = Object.fromEntries(Object.entries(muscles).map(([m, v]) => [m, v / max]));
  const selectedSets = selected ? (muscles[selected] ?? 0) : null;
  return (
    <Section title={t('progress.muscles')}>
      <Surface style={{ gap: space.md }}>
        <View style={{ alignItems: 'center' }}>
          <BodyMap values={heat} selected={selected} onSelect={(m) => setSelected(m === selected ? null : m)} width={300} />
        </View>
        <HeatLegend />
        <Txt variant="small" align="center" color={selected ? 'text' : 'textSecondary'}>
          {selected ? t('progress.muscleSetsValue', { muscle: t(`taxonomy.muscles.${selected}`), value: f.num(selectedSets ?? 0, 1) }) : t('progress.tapMuscle')}
        </Txt>
        <Txt variant="label" color="textSecondary" style={{ marginTop: space.sm }}>
          {t('progress.muscleSets')}
        </Txt>
        <GroupBars
          values={groups}
          secondary={(g: MuscleGroup) => (freq[g] ? t('progress.perWeek', { value: f.num(freq[g], 1) }) : null)}
        />
        <Txt variant="micro" color="textTertiary">
          {t('progress.muscleNote')} {weeks >= 1.5 ? t('progress.freqNote') : ''}
        </Txt>
      </Surface>
    </Section>
  );
}

function EffortSection({ sessions, f }: { sessions: WorkoutSession[]; f: Formatter }) {
  const { t } = useTranslation();
  const points = useMemo(() => effortSeries(sessions), [sessions]);
  const rpe: ChartDatum[] = points.map((p) => ({ key: `r${p.date}`, t: p.date, tick: f.dayMonth(p.date), label: f.date(p.date, 'long'), value: p.sessionRpe, display: p.sessionRpe == null ? '—' : f.num(p.sessionRpe, 0) }));
  const rir: ChartDatum[] = points.map((p) => ({ key: `i${p.date}`, t: p.date, tick: f.dayMonth(p.date), label: f.date(p.date, 'long'), value: p.avgRir, display: p.avgRir == null ? '—' : f.num(p.avgRir, 1) }));
  const hasRpe = rpe.some((d) => d.value != null);
  const hasRir = rir.some((d) => d.value != null);
  if (!hasRpe && !hasRir) return null;
  return (
    <Section title={t('progress.effortTitle')}>
      <View style={{ gap: space.md }}>
        {hasRpe ? <EffortChart title={t('progress.rpe')} data={rpe} /> : null}
        {hasRir ? <EffortChart title={t('progress.avgRir')} data={rir} /> : null}
      </View>
    </Section>
  );
}

function EffortChart({ title, data }: { title: string; data: ChartDatum[] }) {
  const f = useFormat();
  const last = data.map((d, i) => (d.value != null ? i : -1)).filter((i) => i >= 0);
  const [selected, setSelected] = useState<number | null>(null);
  const sel = selected ?? last[last.length - 1] ?? 0;
  return (
    <ChartCard title={title} data={data.filter((d) => d.value != null)} selected={Math.max(0, last.indexOf(sel))}>
      <LineChart data={data} selected={sel} onSelect={setSelected} height={140} zeroBased formatTick={(v) => f.num(v, 1)} accessibilityLabel={title} />
    </ChartCard>
  );
}

function AdherenceSection({ sessions, program, from, to }: { sessions: WorkoutSession[]; program: Program; from: number; to: number }) {
  const { t } = useTranslation();
  const a = useMemo(() => programAdherence(sessions, program, from, to), [sessions, program, from, to]);
  if (!a) return null;
  const ratio = Math.min(1, a.done / a.expected);
  return (
    <Section title={t('progress.adherence')}>
      <Surface style={{ gap: space.sm }}>
        <Txt variant="smallStrong" numberOfLines={1}>
          {program.name}
        </Txt>
        <ProgressBar value={ratio} height={8} />
        <Txt variant="small" color="textSecondary">
          {t('progress.adherenceBody', { done: a.done, total: a.expected, ratio: a.setRatio == null ? '—' : Math.round(a.setRatio * 100) })}
        </Txt>
        <Txt variant="micro" color="textTertiary">
          {t('progress.adherenceNote')}
        </Txt>
      </Surface>
    </Section>
  );
}

function RangeSheet({
  visible,
  initial,
  now,
  onClose,
  onApply,
}: {
  visible: boolean;
  initial: DayRange | null;
  now: number;
  onClose: () => void;
  onApply: (r: DayRange) => void;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const [month, setMonth] = useState(initial?.to ?? now);
  const [draft, setDraft] = useState<{ from: number; to: number | null } | null>(initial);
  const press = (d: number) => {
    if (!draft || draft.to != null) setDraft({ from: d, to: null });
    else if (d < draft.from) setDraft({ from: d, to: draft.from });
    else setDraft({ from: draft.from, to: d });
  };
  const complete = draft && draft.to != null ? { from: draft.from, to: draft.to } : null;
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('progress.customRange')}
      footer={<Button label={t('common.apply')} full disabled={!complete} onPress={() => complete && onApply(complete)} testID="range-apply" />}
    >
      <Txt variant="small" color="textSecondary" style={{ marginBottom: space.sm }}>
        {draft == null
          ? t('progress.rangeHintStart')
          : draft.to == null
            ? t('progress.rangeHintEnd', { from: f.date(draft.from, 'medium') })
            : `${f.date(draft.from, 'medium')} – ${f.date(draft.to, 'medium')}`}
      </Txt>
      <MonthCalendar
        month={month}
        onMonthChange={setMonth}
        range={draft ? { from: draft.from, to: draft.to ?? draft.from } : null}
        onDayPress={press}
        maxDate={addDays(now, 0)}
        today={now}
        testID="range-cal"
      />
    </Sheet>
  );
}

/** Metrics that have a summary tile; which ones show is a user preference. */
const TILE_METRICS = ['sessions', 'sets', 'reps', 'volume', 'duration'] as const;

const styles = StyleSheet.create({
  chips: { gap: space.xs, paddingHorizontal: space.lg },
});
