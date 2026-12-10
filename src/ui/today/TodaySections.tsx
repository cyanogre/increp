import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Dumbbell, Play } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { recommendationBase, listRecommendations, type StoredRecommendation } from '@/data/repos/recommendations';
import { analyzeDay } from '@/domain/analysis';
import { addDays, dayKey, startOfDay, sumTotals } from '@/domain/stats';
import type { Program, RecommendationStatus, SetConfiguration, WorkoutSession } from '@/domain/types';
import { sessionProgress } from '@/domain/workout';
import { abandonWorkout, changeProgramStatus, hasOpenSession, resolveRecommendationById, startFreeWorkout, startProgramDay } from '@/state/actions';
import { loadStepKg, useApp } from '@/state/app';
import { exerciseName, metaLookup, useLibrary } from '@/state/library';
import { Button } from '../components/Button';
import { confirmDialog, ProgressBar, toast } from '../components/Feedback';
import { Section, Surface } from '../components/Layout';
import { StatGrid, StatTile } from '../components/StatTile';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useDbQuery } from '../hooks/useDbQuery';
import { RecommendationCard } from '../progression/RecommendationCard';
import { SessionRow } from '../progress/HistoryTab';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { Wallpaper } from '@/ui/illustrations/Illustration';

/** Hero card: the open workout, the next program day, or how to begin. */
export function NextCard({ open, program }: { open: WorkoutSession | null; program: Program | null }) {
  if (open) return <ResumeCard session={open} />;
  if (program && program.days.length > 0) return <NextDayCard program={program} />;
  return <NoProgramCard />;
}

/** Main Today card: the owner's wallpaper behind, text on the clear left side. */
function HeroFrame({ children, actions, mascot, testID }: { children: ReactNode; actions: ReactNode; mascot: 'lift' | 'rest'; testID?: string }) {
  const { palette } = useTheme();
  return (
    <View testID={testID}>
      <Wallpaper name={mascot === 'lift' ? 'start' : 'today'}>
        <View style={styles.heroBody}>
          <View style={[styles.heroText, { backgroundColor: palette.scrim }]}>{children}</View>
        </View>
        <View style={styles.heroActions}>{actions}</View>
      </Wallpaper>
    </View>
  );
}

function ResumeCard({ session }: { session: WorkoutSession }) {
  const { t } = useTranslation();
  const router = useRouter();
  const f = useFormat();
  const p = sessionProgress(session);
  const discard = async () => {
    const ok = await confirmDialog({ title: t('today.discardTitle'), body: t('today.discardBody'), confirmLabel: t('today.discardCta'), destructive: true });
    if (ok) await abandonWorkout();
  };
  return (
    <HeroFrame
      mascot="lift"
      testID="today-resume"
      actions={
        <>
          <Button label={t('today.resumeCta')} icon={Play} size="lg" full onPress={() => router.push('/workout')} testID="today-resume-cta" />
          <Button label={t('today.discardCta')} variant="quiet" onPress={() => void discard()} />
        </>
      }
    >
      <Txt variant="label" color="accentText">
        {t('today.resumeTitle')}
      </Txt>
      <Txt variant="title" numberOfLines={2}>
        {session.name}
      </Txt>
      <Txt variant="small" color="textSecondary">
        {t('today.resumeBody', { name: f.relativeDay(session.startedAt), time: f.time(session.startedAt) })}
      </Txt>
      <Txt variant="small" color="textSecondary">
        {t('today.setsDone', { done: p.doneSets + p.partialSets, total: p.totalSets })}
      </Txt>
    </HeroFrame>
  );
}

function NextDayCard({ program }: { program: Program }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const byId = useLibrary((s) => s.byId);
  const prefs = useApp((s) => s.prefs);
  const { palette } = useTheme();
  const [starting, setStarting] = useState(false);
  const index = Math.min(program.currentDayIndex, program.days.length - 1);
  const day = program.days[index];
  const a = analyzeDay(day, metaLookup(byId), loadStepKg(prefs));
  const start = async () => {
    if (hasOpenSession()) {
      router.push('/workout');
      return;
    }
    if (day.exercises.length === 0) {
      toast(t('builder.emptyDay'));
      return;
    }
    setStarting(true);
    try {
      if (program.status !== 'active') await changeProgramStatus(program.id, 'active');
      await startProgramDay(program, index);
      router.push('/workout');
    } finally {
      setStarting(false);
    }
  };
  return (
    <HeroFrame
      mascot="lift"
      testID="today-next"
      actions={
        <>
          <Button label={t('today.start')} icon={Play} size="lg" full loading={starting} onPress={() => void start()} testID="today-start" />
          <Button label={t('today.changeDay')} variant="quiet" onPress={() => router.push({ pathname: '/program/[id]', params: { id: program.id } })} />
        </>
      }
    >
      <Txt variant="label" color="accentText">
        {t('today.next')}
      </Txt>
      <Txt variant="title" numberOfLines={2}>
        {day.name}
      </Txt>
      <Txt variant="small" color="textSecondary" numberOfLines={2}>
        {program.name} · {t('today.weekOf', { week: program.currentWeek, weeks: program.weeks })} · {t('today.dayOf', { day: index + 1, days: program.days.length })}
      </Txt>
      <Txt variant="small" color="textSecondary">
        {t('common.exercises', { count: day.exercises.length })} · {t('common.sets', { count: a.setCount })} · {t('common.approxMinutes', { count: Math.max(1, Math.round(a.estimatedSeconds / 60)) })}
      </Txt>
      <View style={styles.exerciseList}>
        {day.exercises.slice(0, 4).map((pe) => (
          <View key={pe.id} style={styles.exerciseRow}>
            <Dumbbell size={14} color={palette.textTertiary} />
            <Txt variant="small" numberOfLines={1} style={styles.flex}>
              {exerciseName(byId.get(pe.exerciseId), i18n.language, pe.exerciseId)}
            </Txt>
          </View>
        ))}
        {day.exercises.length > 4 ? (
          <Txt variant="small" color="textSecondary">
            +{day.exercises.length - 4}
          </Txt>
        ) : null}
      </View>
    </HeroFrame>
  );
}

function NoProgramCard() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <HeroFrame mascot="rest" testID="today-empty" actions={<Button label={t('today.browsePrograms')} size="lg" full onPress={() => router.push('/programs')} testID="today-browse" />}>
      <Txt variant="title">{t('today.noProgram')}</Txt>
      <Txt variant="small" color="textSecondary">
        {t('today.noProgramBody')}
      </Txt>
    </HeroFrame>
  );
}

// ---------------------------------------------------------------------------

export function ProgramSection({ program }: { program: Program }) {
  const { t } = useTranslation();
  const router = useRouter();
  const f = useFormat();
  const perWeek = Math.max(1, program.days.length);
  const ratio = Math.min(1, ((program.currentWeek - 1) * perWeek + program.currentDayIndex) / (program.weeks * perWeek));
  return (
    <Section title={t('settings.homeSectionNames.program')}>
      <Surface>
        <View style={styles.rowBetween}>
          <Txt variant="heading" numberOfLines={1} style={styles.flex}>
            {program.name}
          </Txt>
          <Button label={t('today.viewProgram')} variant="quiet" onPress={() => router.push({ pathname: '/program/[id]', params: { id: program.id } })} />
        </View>
        <Txt variant="small" color="textSecondary" style={{ marginBottom: space.sm }}>
          {t('today.weekOf', { week: program.currentWeek, weeks: program.weeks })} · {t('today.programProgress', { pct: f.percent(ratio) })}
        </Txt>
        <ProgressBar value={ratio} height={6} label={t('today.programProgress', { pct: f.percent(ratio) })} />
      </Surface>
    </Section>
  );
}

export function UpcomingSection({ program }: { program: Program }) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const n = program.days.length;
  if (n < 2) return null;
  const items = Array.from({ length: Math.min(3, n - 1) }, (_, k) => {
    const raw = program.currentDayIndex + k + 1;
    return { day: program.days[raw % n], index: raw % n, week: program.currentWeek + Math.floor(raw / n) };
  }).filter((x) => x.week <= program.weeks);
  if (items.length === 0) return null;
  return (
    <Section title={t('today.upcoming')}>
      <Surface padded={false} style={styles.listSurface}>
        {items.map((x, i) => (
          <View key={`${x.week}-${x.index}`} style={[styles.upcoming, i < items.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line }]}>
            <Txt variant="micro" color="textSecondary" style={styles.upcomingWhen}>
              {t('common.week')} {x.week} · {t('common.day')} {x.index + 1}
            </Txt>
            <Txt variant="bodyStrong" numberOfLines={1} style={styles.flex}>
              {x.day.name}
            </Txt>
          </View>
        ))}
      </Surface>
    </Section>
  );
}

export function RecommendationsSection() {
  const { t, i18n } = useTranslation();
  const byId = useLibrary((s) => s.byId);
  const [statuses, setStatuses] = useState<Record<string, RecommendationStatus>>({});
  const q = useDbQuery(async (db) => {
    const recs = (await listRecommendations(db, { status: 'pending', actionableOnly: true })).slice(0, 3);
    const bases: Record<string, SetConfiguration | null> = {};
    for (const r of recs) bases[r.id] = await recommendationBase(db, r);
    return { recs, bases };
  }, []);
  const recs = q.data?.recs ?? [];
  if (recs.length === 0) return null;
  const resolve = async (rec: StoredRecommendation, decision: 'accepted' | 'rejected' | 'modified', changes?: Partial<SetConfiguration>) => {
    await resolveRecommendationById(rec.id, decision, changes);
    setStatuses((s) => ({ ...s, [rec.id]: decision }));
    toast(decision === 'rejected' ? t('progression.rejected') : t('progression.applied'));
  };
  return (
    <Section title={t('today.recommendations')}>
      <Txt variant="small" color="textSecondary" style={{ marginBottom: space.sm }}>
        {t('today.recommendationsBody')}
      </Txt>
      <View style={{ gap: space.sm }}>
        {recs.map((r, i) => (
          <RecommendationCard
            key={r.id}
            rec={r}
            title={exerciseName(byId.get(r.exerciseId), i18n.language, r.exerciseId)}
            base={q.data?.bases[r.id] ?? null}
            status={statuses[r.id] ?? r.status}
            onResolve={(d, c) => resolve(r, d, c)}
            testID={`today-rec-${i}`}
          />
        ))}
      </View>
    </Section>
  );
}

export function LastSection({ session }: { session: WorkoutSession | undefined }) {
  const { t } = useTranslation();
  return (
    <Section title={t('today.last')}>
      {session ? (
        <Surface padded={false} style={styles.listSurface}>
          <SessionRow session={session} />
        </Surface>
      ) : (
        <Txt variant="small" color="textSecondary">
          {t('today.nothingYet')}
        </Txt>
      )}
    </Section>
  );
}

export function WeekSection({ sessions, now }: { sessions: WorkoutSession[]; now: number }) {
  const { t } = useTranslation();
  const f = useFormat();
  const { palette } = useTheme();
  const from = addDays(startOfDay(now), -6);
  const recent = sessions.filter((s) => s.startedAt >= from);
  const totals = sumTotals(recent);
  const trained = new Set(recent.map((s) => dayKey(s.startedAt)));
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  return (
    <Section title={t('today.summary')}>
      <Surface>
        <View style={styles.week} testID="today-week">
          {days.map((d) => {
            const on = trained.has(dayKey(d));
            const isToday = dayKey(d) === dayKey(now);
            const name = f.weekday(d);
            return (
              <View key={d} style={styles.weekDay} accessible accessibilityLabel={t(on ? 'today.dayTrained' : 'today.dayNotTrained', { day: name })}>
                <Txt variant="micro" color={isToday ? 'accentText' : 'textSecondary'}>
                  {name.replace('.', '').slice(0, 2)}
                </Txt>
                <View
                  style={[
                    styles.dot,
                    { borderColor: isToday ? palette.accent : palette.lineStrong, backgroundColor: on ? palette.accent : 'transparent', borderWidth: isToday ? 2 : 1 },
                  ]}
                />
              </View>
            );
          })}
        </View>
      </Surface>
      <View style={{ marginTop: space.sm }}>
        <StatGrid>
          <StatTile label={t('progress.metrics.sessions')} value={f.num(totals.sessions, 0)} />
          <StatTile label={t('progress.metrics.sets')} value={f.num(totals.sets, 0)} />
          <StatTile label={t('progress.metrics.volume')} value={totals.volume > 0 ? f.volume(totals.volume) : '—'} />
        </StatGrid>
      </View>
    </Section>
  );
}

export function FreeSection() {
  const { palette } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const start = async () => {
    if (hasOpenSession()) {
      router.push('/workout');
      return;
    }
    await startFreeWorkout();
    router.push('/workout');
  };
  return (
    <Section title={t('today.startFree')}>
      <Wallpaper name="free" style={styles.freeCard}>
        <View style={[styles.freeScrim, { backgroundColor: palette.scrim }]}>
          <Txt variant="small" color="textSecondary">
            {t('today.freeBody')}
          </Txt>
        </View>
        <Button label={t('today.startFree')} icon={Dumbbell} variant="secondary" full onPress={() => void start()} testID="today-free" />
      </Wallpaper>
    </Section>
  );
}

const styles = StyleSheet.create({
  freeScrim: { alignSelf: 'flex-start', maxWidth: '72%', padding: space.sm, borderRadius: radius.md, marginBottom: space.sm },
  flex: { flex: 1 },
  heroText: { maxWidth: '78%', alignSelf: 'flex-start', gap: 2, padding: space.md, marginLeft: -space.sm, marginTop: -space.sm, borderRadius: radius.lg },
  freeCard: { padding: space.lg },
  hero: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  heroBody: { flexDirection: 'row', padding: space.lg, paddingBottom: space.md, gap: space.sm },
  heroMascot: { marginTop: -space.xs, marginRight: -space.xs },
  heroActions: { paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.xs },
  exerciseList: { marginTop: space.md, gap: space.xs },
  exerciseRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  listSurface: { paddingHorizontal: space.md },
  upcoming: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  upcomingWhen: { width: 92 },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', gap: space.xs, minWidth: 36 },
  dot: { width: 22, height: 22, borderRadius: 11 },
});
