import { useState } from 'react';
import { bodyOf, sessionKcal, sessionKcalInput } from '@/domain/body';
import { useLibrary } from '@/state/library';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChartLine, Ellipsis, HeartPulse, NotebookPen, Trash } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { loadSession, previousEquivalentSession } from '@/data/repos/sessions';
import { newId } from '@/domain/ids';
import { sessionTotals } from '@/domain/stats';
import type { SessionExercise, SessionSet, WorkoutSession } from '@/domain/types';
import { reduceWorkout, type WorkoutAction } from '@/domain/workout';
import { deleteSavedSession, updateSavedSession } from '@/state/actions';
import { loadStepKg, useApp } from '@/state/app';
import { Button, IconButton } from '@/ui/components/Button';
import { EmptyState, Sheet, Tag, confirmDialog, toast } from '@/ui/components/Feedback';
import { ListRow, TextField } from '@/ui/components/Inputs';
import { Screen, Section, Surface } from '@/ui/components/Layout';
import { StatGrid, StatTile } from '@/ui/components/StatTile';
import { Txt } from '@/ui/components/Text';
import { useFormat } from '@/ui/format';
import { useDbQuery } from '@/ui/hooks/useDbQuery';
import { RpeScale, SessionComparison } from '@/ui/progress/SessionBits';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { space } from '@/ui/theme/tokens';
import { SetSheet } from '@/ui/workout/SetSheet';

/**
 * A saved session: what was planned and what was recorded. Results, notes
 * and RPE can be corrected (records are recomputed); the session can be
 * deleted from history.
 */
export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const q = useDbQuery(async (db) => {
    const session = await loadSession(db, id);
    const previous = session ? await previousEquivalentSession(db, session) : null;
    return { session, previous };
  }, [id]);
  if (q.data && !q.data.session) {
    return (
      <Screen back title={t('progress.sessionDetail')}>
        <EmptyState title={t('progress.sessionNotFound')} action={<Button label={t('common.back')} onPress={() => router.back()} />} />
      </Screen>
    );
  }
  if (!q.data?.session) return <Screen back title={t('progress.sessionDetail')}>{null}</Screen>;
  return <Detail session={q.data.session} previous={q.data.previous} />;
}

function Detail({ session, previous }: { session: WorkoutSession; previous: WorkoutSession | null }) {
  const { t } = useTranslation();
  const router = useRouter();
  const f = useFormat();
  const { palette } = useTheme();
  const prefs = useApp((s) => s.prefs);
  const [menu, setMenu] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState(session.notes);
  const [editing, setEditing] = useState<{ set: SessionSet; exercise: SessionExercise; title: string } | null>(null);
  const tot = sessionTotals(session);
  const byId = useLibrary((s) => s.byId);
  const kcal = sessionKcal(sessionKcalInput(session, tot.durationMs / 1000, (id) => byId.get(id)?.met ?? null), bodyOf(prefs));

  const apply = async (action: WorkoutAction, affected: string[]) => {
    const next = reduceWorkout(session, action, { now: Date.now(), newId, loadStep: loadStepKg(prefs) });
    if (next === session) return;
    await updateSavedSession(next, affected);
    toast(t('progress.sessionUpdated'));
  };

  const remove = async () => {
    setMenu(false);
    const ok = await confirmDialog({ title: t('progress.deleteSession'), body: t('progress.deleteSessionBody'), confirmLabel: t('common.delete'), destructive: true });
    if (!ok) return;
    await deleteSavedSession(session.id);
    toast(t('progress.sessionDeleted'));
    if (router.canGoBack()) router.back();
    else router.replace('/progress');
  };

  return (
    <Screen
      back
      title={session.name}
      subtitle={`${f.date(session.startedAt, 'long')} · ${f.time(session.startedAt)}`}
      right={<IconButton icon={Ellipsis} label={t('programs.menu')} onPress={() => setMenu(true)} testID="session-menu" />}
      testID="session-detail"
    >
      <StatGrid>
        <StatTile label={t('summary.duration')} value={f.duration(tot.durationMs / 1000)} />
        <StatTile label={t('summary.sets')} value={`${tot.sets}/${tot.plannedSets}`} />
        <StatTile label={t('summary.reps')} value={f.num(tot.reps, 0)} />
        <StatTile label={t('summary.volume')} value={tot.volume > 0 ? f.volume(tot.volume) : '—'} />
        {kcal != null ? <StatTile label={t('body.kcal')} value={t('body.kcalValue', { value: f.num(Math.round(kcal), 0) })} testID="session-kcal" /> : null}
      </StatGrid>

      {previous ? <SessionComparison current={session} previous={previous} /> : null}

      <Section title={t('summary.exercises')}>
        <View style={{ gap: space.md }}>
          {session.exercises.map((e) => {
            const time = e.config.tracking === 'time';
            let w = 0;
            let wu = 0;
            return (
              <Surface key={e.id} padded={false}>
                <Pressable
                  onPress={() => router.push({ pathname: '/stats/[id]', params: { id: e.exerciseId } })}
                  accessibilityRole="button"
                  style={styles.exHead}
                >
                  <Txt variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>
                    {e.exerciseName}
                  </Txt>
                  {e.substitutedFrom ? <Tag label={t('summary.substituted')} /> : null}
                  <ChartLine size={18} color={palette.textSecondary} />
                </Pressable>
                {e.sets.map((s) => {
                  const label = s.kind === 'warmup' ? t('sets.warmupLabel', { n: ++wu }) : t('sets.setLabel', { n: ++w });
                  const recorded = s.status === 'done' || s.status === 'partial';
                  const result = recorded
                    ? `${time ? f.clock(s.actual.reps ?? 0) : t('common.reps', { count: s.actual.reps ?? 0 })}${s.actual.load ? ` × ${f.weight(s.actual.load)}` : ''}`
                    : t(s.status === 'skipped' ? 'workout.statusSkipped' : 'workout.statusPending');
                  const target = `${time ? f.clock(s.planned.reps) : s.planned.reps}${s.planned.load ? ` × ${f.weight(s.planned.load)}` : ''}`;
                  return (
                    <Pressable
                      key={s.id}
                      disabled={!recorded}
                      onPress={() => setEditing({ set: s, exercise: e, title: label })}
                      accessibilityRole={recorded ? 'button' : undefined}
                      accessibilityHint={recorded ? t('progress.editResult') : undefined}
                      style={({ pressed }) => [styles.setRow, { borderTopColor: palette.line }, pressed && { backgroundColor: palette.surfacePressed }]}
                      testID={`session-set-${s.id}`}
                    >
                      <Txt variant="small" color="textSecondary" style={styles.setLabel}>
                        {label}
                      </Txt>
                      <View style={{ flex: 1 }}>
                        <Txt variant={recorded ? 'bodyStrong' : 'body'} color={recorded ? (s.status === 'partial' ? 'text' : 'text') : 'textTertiary'} tabular>
                          {result}
                        </Txt>
                        <Txt variant="micro" color="textTertiary" tabular>
                          {t('progress.target', { value: target })}
                          {recorded && s.actual.rir != null ? ` · RIR ${s.actual.rir}` : ''}
                        </Txt>
                      </View>
                      {s.pain ? <HeartPulse size={16} color={palette.warning} accessibilityLabel={t('workout.painShort')} /> : null}
                    </Pressable>
                  );
                })}
                {e.notes ? (
                  <Txt variant="small" color="textSecondary" style={styles.exNotes}>
                    {e.notes}
                  </Txt>
                ) : null}
              </Surface>
            );
          })}
        </View>
      </Section>

      <Section title={t('workout.rpeQuestion')}>
        <RpeScale value={session.sessionRpe} onChange={(v) => void apply({ type: 'setSessionRpe', rpe: session.sessionRpe === v ? null : v }, [])} />
      </Section>

      <Section
        title={t('workout.sessionNotes')}
        action={
          <Button
            label={t('common.edit')}
            variant="quiet"
            onPress={() => {
              setNotes(session.notes);
              setNotesOpen(true);
            }}
          />
        }
      >
        <Txt color={session.notes ? 'text' : 'textSecondary'}>{session.notes || t('progress.noNotes')}</Txt>
      </Section>

      <Sheet visible={menu} onClose={() => setMenu(false)} title={session.name}>
        <ListRow
          title={t('workout.sessionNotes')}
          icon={NotebookPen}
          onPress={() => {
            setMenu(false);
            setNotes(session.notes);
            setNotesOpen(true);
          }}
        />
        <ListRow title={t('progress.deleteSession')} icon={Trash} destructive divider={false} onPress={remove} testID="session-delete" />
      </Sheet>

      <Sheet
        visible={notesOpen}
        onClose={() => setNotesOpen(false)}
        title={t('workout.sessionNotes')}
        footer={
          <Button
            label={t('common.save')}
            full
            onPress={() => {
              setNotesOpen(false);
              void apply({ type: 'setNotes', notes }, []);
            }}
          />
        }
      >
        <TextField value={notes} onChangeText={setNotes} multiline maxLength={4000} style={{ minHeight: 120 }} placeholder={t('workout.notesPlaceholder')} />
      </Sheet>

      <SetSheet
        set={editing?.set ?? null}
        title={editing ? `${editing.exercise.exerciseName} · ${editing.title}` : ''}
        timeBased={editing?.exercise.config.tracking === 'time'}
        historical
        onClose={() => setEditing(null)}
        dispatch={(a) => editing && void apply(a, [editing.exercise.exerciseId])}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  exHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 52 },
  setLabel: { width: 76 },
  exNotes: { paddingHorizontal: space.lg, paddingBottom: space.md },
});
