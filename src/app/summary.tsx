import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { HeartPulse } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { previousEquivalentSession } from '@/data/repos/sessions';
import { recommendationBase, type StoredRecommendation } from '@/data/repos/recommendations';
import { metCorrection, sessionKcal } from '@/domain/body';
import { playSound } from '@/services/feedback';
import { CELEBRATED_RECORDS } from '@/domain/records';
import type { RecommendationStatus, SessionExercise, SetConfiguration, WorkoutSession } from '@/domain/types';
import { activeElapsedMs, sessionProgress, sessionTotalReps, sessionVolume } from '@/domain/workout';
import { resolveRecommendationById, saveSessionRpe } from '@/state/actions';
import { useApp } from '@/state/app';
import { useLibrary } from '@/state/library';
import { useSummary } from '@/state/summary';
import { Button } from '@/ui/components/Button';
import { EmptyState, Tag, toast } from '@/ui/components/Feedback';
import { Screen, Section, Surface } from '@/ui/components/Layout';
import { StatGrid, StatTile } from '@/ui/components/StatTile';
import { Txt } from '@/ui/components/Text';
import { useFormat, type Formatter } from '@/ui/format';
import { useDbQuery } from '@/ui/hooks/useDbQuery';
import { RecommendationCard } from '@/ui/progression/RecommendationCard';
import { recommendationReason, recordValue } from '@/ui/progression/text';
import { SessionComparison, RpeScale } from '@/ui/progress/SessionBits';
import { setsSummary } from '@/ui/progress/setsText';
import { Hanko } from '@/ui/decor/Decor';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { space } from '@/ui/theme/tokens';
import { Banner } from '@/ui/illustrations/Illustration';
import { XpGain } from '@/ui/rpg/XpGain';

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
  const prefs = useApp((s) => s.prefs);
  const byId = useLibrary((s) => s.byId);
  const [rpe, setRpe] = useState<number | null>(session.sessionRpe);
  const [statuses, setStatuses] = useState<Record<string, RecommendationStatus>>({});

  const progress = sessionProgress(session);
  const volume = sessionVolume(session);
  const reps = sessionTotalReps(session);
  const seconds = Math.round(activeElapsedMs(session, session.endedAt ?? session.updatedAt) / 1000);
  const body = { sex: prefs.sex, heightCm: prefs.heightCm, weightKg: prefs.bodyWeightKg, birthYear: prefs.birthYear };
  const kcal = sessionKcal(
    {
      exercises: session.exercises.map((e) => ({ met: byId.get(e.exerciseId)?.met ?? null, doneSets: e.sets.filter((x) => x.status === 'done' || x.status === 'partial').length })),
      activeSeconds: seconds,
    },
    body,
  );
  const kcalCorrected = metCorrection(body) !== 1;
  const nameOf = (exerciseId: string) => session.exercises.find((e) => e.exerciseId === exerciseId)?.exerciseName ?? exerciseId;
  const painCount = session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.pain).length, 0);

  const improved = records.filter((r) => r.improved && CELEBRATED_RECORDS.includes(r.candidate.type));
  // First values of an exercise are baselines, not records: count exercises.
  const baselines = new Set(records.filter((r) => r.previous == null).map((r) => r.candidate.exerciseId)).size;
  // One closing sound per summary: a brighter one when there is a new record.
  const celebrated = useRef(false);
  const hasRecord = improved.length > 0;
  useEffect(() => {
    if (celebrated.current) return;
    celebrated.current = true;
    playSound(hasRecord ? 'record' : 'complete');
  }, [hasRecord]);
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
      <View style={styles.hero}>
        <Banner name="summary" height={150} style={{ alignSelf: 'stretch' }} />
        {improved.length > 0 ? <Hanko size={56} style={styles.heroStamp} /> : null}
      </View>
      <View style={{ marginTop: space.sm }}>
        <XpGain session={session} records={improved.length} />
      </View>
      <View style={{ marginTop: space.sm }}>
        <StatGrid>
          <StatTile label={t('summary.duration')} value={f.duration(seconds)} />
          <StatTile label={t('summary.sets')} value={`${progress.doneSets + progress.partialSets}/${progress.totalSets}`} />
          <StatTile label={t('summary.reps')} value={f.num(reps, 0)} />
          <StatTile label={t('summary.volume')} value={volume > 0 ? f.volume(volume) : '—'} />
          <StatTile label={t('body.kcal')} value={kcal != null ? t('body.kcalValue', { value: f.num(Math.round(kcal), 0) }) : '—'} testID="summary-kcal" />
        </StatGrid>
      </View>
      <Txt variant="micro" color="textSecondary" style={{ marginTop: space.sm }}>
        {kcal != null ? t('body.kcalNote', { corrected: kcalCorrected ? t('body.kcalCorrected') : '' }) : t('body.kcalMissing')}
      </Txt>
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

      {previous ? <SessionComparison current={session} previous={previous} /> : null}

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
                <Hanko size={36} />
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
                <Txt variant="label" color="textSecondary">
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

/** "6 · 7 · 8 · 9 @ 60 kg" with skipped sets shown as a dash. */
function ExerciseLine({ e, f }: { e: SessionExercise; f: Formatter }) {
  const { t } = useTranslation();
  const time = e.config.tracking === 'time';
  const text = setsSummary(e.sets, time, f);
  return (
    <View style={styles.exLine}>
      <View style={{ flex: 1 }}>
        <Txt variant="smallStrong" numberOfLines={1}>
          {e.exerciseName}
        </Txt>
        <Txt variant="small" color="textSecondary" tabular numberOfLines={2}>
          {text ?? t('summary.notDone')}
        </Txt>
      </View>
      {e.substitutedFrom ? <Tag label={t('summary.substituted')} /> : null}
      {e.sets.some((s) => s.pain) ? <Tag label={t('workout.painShort')} tone="warning" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: space.xs },
  heroStamp: { position: 'absolute', right: '18%', top: space.lg },
  note: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  record: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  exLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
