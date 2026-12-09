import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { HeartPulse, Trophy } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { previousEquivalentSession } from '@/data/repos/sessions';
import { recommendationBase, type StoredRecommendation } from '@/data/repos/recommendations';
import { CELEBRATED_RECORDS } from '@/domain/records';
import type { RecommendationStatus, SessionExercise, SetConfiguration, WorkoutSession } from '@/domain/types';
import { activeElapsedMs, sessionProgress, sessionTotalReps, sessionVolume } from '@/domain/workout';
import { resolveRecommendationById, saveSessionRpe } from '@/state/actions';
import { useApp } from '@/state/app';
import { useSummary } from '@/state/summary';
import { Button } from '@/ui/components/Button';
import { EmptyState, Tag, toast } from '@/ui/components/Feedback';
import { Screen, Section, Surface } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { useFormat, type Formatter } from '@/ui/format';
import { useDbQuery } from '@/ui/hooks/useDbQuery';
import { RecommendationCard } from '@/ui/progression/RecommendationCard';
import { recommendationReason, recordValue } from '@/ui/progression/text';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { radius, space } from '@/ui/theme/tokens';

export default function SummaryScreen() {
  const session = useSummary((s) => s.session);
  const result = useSummary((s) => s.result);
  const { t } = useTranslation();
  const router = useRouter();
  if (!session || !result) {
    return (
      <Screen title={t('summary.title')}>
        <EmptyState title={t('summary.empty')} action={<Button label={t('summary.close')} onPress={() => router.replace('/')} />} />
      </Screen>
    );
  }
  return <Summary session={session} recommendations={result.recommendations} records={result.records} />;
}

type Result = NonNullable<ReturnType<typeof useSummary.getState>['result']>;

function Summary({ session, recommendations, records }: { session: WorkoutSession; recommendations: StoredRecommendation[]; records: Result['records'] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const f = useFormat();
  const { palette } = useTheme();
  const progressionEnabled = useApp((s) => s.prefs.progressionEnabled);
  const [rpe, setRpe] = useState<number | null>(session.sessionRpe);
  const [statuses, setStatuses] = useState<Record<string, RecommendationStatus>>({});

  const progress = sessionProgress(session);
  const volume = sessionVolume(session);
  const reps = sessionTotalReps(session);
  const seconds = Math.round(activeElapsedMs(session, session.endedAt ?? session.updatedAt) / 1000);
  const nameOf = (exerciseId: string) => session.exercises.find((e) => e.exerciseId === exerciseId)?.exerciseName ?? exerciseId;
  const painCount = session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.pain).length, 0);

  const improved = records.filter((r) => r.improved && CELEBRATED_RECORDS.includes(r.candidate.type));
  // First values of an exercise are baselines, not records: count exercises.
  const baselines = new Set(records.filter((r) => r.previous == null).map((r) => r.candidate.exerciseId)).size;
  const actionable = recommendations.filter((r) => r.kind !== 'maintain');
  const maintains = recommendations.filter((r) => r.kind === 'maintain');

  const extra = useDbQuery(
    async (db) => {
      const previous = await previousEquivalentSession(db, session);
      const bases: Record<string, SetConfiguration | null> = {};
      for (const r of recommendations) bases[r.id] = await recommendationBase(db, r);
      return { previous, bases };
    },
    [session.id],
    // Snapshot: "from" values must not change after a recommendation is applied.
    { live: false },
  );
  const previous = extra.data?.previous ?? null;

  const resolve = async (rec: StoredRecommendation, decision: 'accepted' | 'rejected' | 'modified', changes?: Partial<SetConfiguration>) => {
    await resolveRecommendationById(rec.id, decision, changes);
    setStatuses((s) => ({ ...s, [rec.id]: decision }));
    toast(decision === 'rejected' ? t('progression.rejected') : t('progression.applied'));
  };

  const pickRpe = async (v: number) => {
    const next = rpe === v ? null : v;
    setRpe(next);
    await saveSessionRpe(session, next);
    useSummary.getState().set({ ...session, sessionRpe: next }, useSummary.getState().result);
  };

  return (
    <Screen
      large
      title={t('summary.title')}
      subtitle={`${session.name} · ${f.date(session.startedAt, 'medium')}`}
      footer={<Button label={t('summary.close')} size="lg" full onPress={() => router.replace('/')} testID="summary-close" />}
      testID="summary"
    >
      <View style={styles.grid}>
        <Stat label={t('summary.duration')} value={f.duration(seconds)} />
        <Stat label={t('summary.sets')} value={`${progress.doneSets + progress.partialSets}/${progress.totalSets}`} />
        <Stat label={t('summary.reps')} value={f.num(reps, 0)} />
        <Stat label={t('summary.volume')} value={volume > 0 ? f.volume(volume) : '—'} />
      </View>
      {progress.skippedSets > 0 ? (
        <Txt variant="small" color="textSecondary" style={{ marginTop: space.sm }}>
          {t('summary.skippedNote', { count: progress.skippedSets })}
        </Txt>
      ) : null}
      {painCount > 0 ? (
        <View style={[styles.note, { marginTop: space.sm }]}>
          <HeartPulse size={16} color={palette.warning} />
          <Txt variant="small" color="textSecondary" style={{ flex: 1 }}>
            {t('summary.painNote')}
          </Txt>
        </View>
      ) : null}

      {previous ? <Comparison current={session} previous={previous} f={f} /> : null}

      <Section title={t('summary.exercises')}>
        <View style={{ gap: space.sm }}>
          {session.exercises.map((e) => (
            <ExerciseLine key={e.id} e={e} f={f} />
          ))}
        </View>
      </Section>

      <Section title={t('summary.records')}>
        {improved.length === 0 ? (
          <Txt color="textSecondary">{baselines > 0 ? t('summary.firstMarks', { count: baselines }) : t('summary.noRecords')}</Txt>
        ) : (
          <View style={{ gap: space.sm }}>
            {improved.map((r) => (
              <Surface key={`${r.candidate.exerciseId}-${r.candidate.type}`} padded={false} style={styles.record}>
                <Trophy size={20} color={palette.accentText} />
                <View style={{ flex: 1 }}>
                  <Txt variant="smallStrong" numberOfLines={1}>
                    {nameOf(r.candidate.exerciseId)}
                  </Txt>
                  <Txt variant="micro" color="textSecondary">
                    {t(`progress.recordTypes.${r.candidate.type}`)}
                    {r.candidate.estimated ? ` · ${t('common.estimate')}` : ''}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt variant="number" tabular>
                    {recordValue(r.candidate.type, r.candidate.value, f)}
                  </Txt>
                  {r.previous != null ? (
                    <Txt variant="micro" color="textSecondary">
                      {t('summary.previousBest', { value: recordValue(r.candidate.type, r.previous, f) })}
                    </Txt>
                  ) : null}
                </View>
              </Surface>
            ))}
          </View>
        )}
      </Section>

      <Section title={t('summary.recommendations')}>
        {!progressionEnabled ? (
          <Txt color="textSecondary">{t('summary.noRecommendations')}</Txt>
        ) : (
          <View style={{ gap: space.sm }}>
            {recommendations.length === 0 ? <Txt color="textSecondary">{t('summary.noRecsYet')}</Txt> : null}
            {actionable.map((r, i) => (
              <RecommendationCard
                key={r.id}
                rec={r}
                title={nameOf(r.exerciseId)}
                base={extra.data?.bases[r.id] ?? null}
                status={statuses[r.id] ?? r.status}
                onResolve={(d, c) => resolve(r, d, c)}
                testID={`rec-${i}`}
              />
            ))}
            {maintains.length > 0 ? (
              <Surface style={{ gap: space.md }}>
                <Txt variant="label" caps color="textSecondary">
                  {t('progression.kinds.maintain')}
                </Txt>
                {maintains.map((m) => (
                  <View key={m.id} style={{ gap: 2 }}>
                    <Txt variant="smallStrong">{nameOf(m.exerciseId)}</Txt>
                    <Txt variant="small" color="textSecondary">
                      {recommendationReason(m, t, f)}
                    </Txt>
                  </View>
                ))}
              </Surface>
            ) : null}
            <Txt variant="micro" color="textTertiary">
              {t('summary.recommendationsNote')}
            </Txt>
          </View>
        )}
      </Section>

      <Section title={t('workout.rpeQuestion')}>
        <Txt variant="small" color="textSecondary" style={{ marginBottom: space.sm }}>
          {t('workout.rpeHint')}
        </Txt>
        <RpeScale value={rpe} onChange={(v) => void pickRpe(v)} />
      </Section>
    </Screen>
  );
}

/** 1–10 scale on one row; tapping the selected value clears it. */
function RpeScale({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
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

function Stat({ label, value }: { label: string; value: string }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <Txt variant="label" color="textSecondary" caps numberOfLines={1}>
        {label}
      </Txt>
      <Txt variant="title" tabular numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
    </View>
  );
}

/** "6 · 7 · 8 · 9 @ 60 kg" with skipped sets shown as a dash. */
function ExerciseLine({ e, f }: { e: SessionExercise; f: Formatter }) {
  const { t } = useTranslation();
  const time = e.config.tracking === 'time';
  const work = e.sets.filter((s) => s.kind === 'work');
  const done = work.filter((s) => s.status === 'done' || s.status === 'partial');
  const loads = [...new Set(done.map((s) => s.actual.load).filter((x): x is number => x != null && x > 0))];
  const text = work.map((s) => (s.status === 'done' || s.status === 'partial' ? (time ? f.clock(s.actual.reps ?? 0) : String(s.actual.reps ?? 0)) : '–')).join(' · ');
  const loadText = loads.length === 0 ? '' : loads.length === 1 ? ` @ ${f.weight(loads[0])}` : ` @ ${f.weight(Math.min(...loads))}–${f.weight(Math.max(...loads))}`;
  return (
    <View style={styles.exLine}>
      <View style={{ flex: 1 }}>
        <Txt variant="smallStrong" numberOfLines={1}>
          {e.exerciseName}
        </Txt>
        <Txt variant="small" color="textSecondary" tabular numberOfLines={2}>
          {done.length === 0 ? t('summary.notDone') : `${text}${loadText}`}
        </Txt>
      </View>
      {e.substitutedFrom ? <Tag label={t('summary.substituted')} /> : null}
      {e.sets.some((s) => s.pain) ? <Tag label={t('workout.painShort')} tone="warning" /> : null}
    </View>
  );
}

/** Recorded totals vs the last equivalent session (same program day). */
function Comparison({ current, previous, f }: { current: WorkoutSession; previous: WorkoutSession; f: Formatter }) {
  const { t } = useTranslation();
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  stat: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.xs },
  note: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  record: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  exLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  compare: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.sm },
  compareRow: { flexDirection: 'row', alignItems: 'center' },
  rpe: { flexDirection: 'row', gap: 4 },
  rpeItem: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
