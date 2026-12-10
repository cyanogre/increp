import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  ArrowRightLeft,
  Clock,
  Ellipsis,
  Flag,
  Info,
  ListPlus,
  NotebookPen,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipForward,
  Trash,
  Undo2,
  Weight,
  X,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { exerciseHistory } from '@/data/repos/sessions';
import type { SessionExercise, SessionSet, WorkoutSession } from '@/domain/types';
import { bodyOf, sessionKcal, sessionKcalInput } from '@/domain/body';
import { activeElapsedMs, circuitRound, currentSet, restRemainingMs, sessionProgress } from '@/domain/workout';
import { cancelRestNotification, haptic, playRestEnd, playSound, scheduleRestNotification } from '@/services/feedback';
import { abandonWorkout, addExercisesToSession, finishWorkout } from '@/state/actions';
import { useApp } from '@/state/app';
import { exerciseName, useLibrary } from '@/state/library';
import { usePicker } from '@/state/picker';
import { useWorkout } from '@/state/workout';
import { Button, IconButton } from '@/ui/components/Button';
import { ExerciseImage } from '@/ui/components/ExerciseImage';
import { EmptyState, ProgressBar, Sheet, confirmDialog, toast } from '@/ui/components/Feedback';
import { ListRow, Stepper, TextField } from '@/ui/components/Inputs';
import { Ladder, stepsFromSession } from '@/ui/components/Ladder';
import { Screen } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { useFormat } from '@/ui/format';
import { useDbQuery } from '@/ui/hooks/useDbQuery';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { radius, space } from '@/ui/theme/tokens';
import { RestPanel } from '@/ui/workout/RestPanel';
import { SetEntry } from '@/ui/workout/SetEntry';
import { SetSheet } from '@/ui/workout/SetSheet';
import { useNow } from '@/ui/workout/useNow';

type SheetKind = null | 'session' | 'exercise' | 'notes' | 'sessionNotes' | 'rest' | 'load';

export default function WorkoutScreen() {
  const session = useWorkout((s) => s.session);
  const { t } = useTranslation();
  const router = useRouter();
  if (!session || (session.status !== 'active' && session.status !== 'paused')) {
    return (
      <Screen back title={t('workout.title')} onBack={() => router.replace('/')}>
        <EmptyState title={t('workout.noSession')} action={<Button label={t('summary.close')} onPress={() => router.replace('/')} />} />
      </Screen>
    );
  }
  return <ActiveWorkout session={session} />;
}

function ActiveWorkout({ session }: { session: WorkoutSession }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { palette } = useTheme();
  const f = useFormat();
  const prefs = useApp((s) => s.prefs);
  const byId = useLibrary((s) => s.byId);
  const dispatch = useWorkout((s) => s.dispatch);
  const undo = useWorkout((s) => s.undo);
  const canUndo = useWorkout((s) => s.undoStack.length > 0);
  const saveError = useWorkout((s) => s.saveError);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [editSet, setEditSet] = useState<SessionSet | null>(null);
  const [notes, setNotes] = useState('');
  const [restValue, setRestValue] = useState(90);
  const [loadValue, setLoadValue] = useState<number | null>(null);
  const [finishing, setFinishing] = useState(false);

  const paused = session.status === 'paused';
  const exercise: SessionExercise | undefined = session.exercises[session.currentExerciseIndex];
  const set = currentSet(session);
  const resting = !!session.rest;
  const now = useNow(true, resting ? 250 : 1000);
  const remaining = restRemainingMs(session, now);
  const showRest = resting && remaining > 0;
  const progress = sessionProgress(session);
  const meta = exercise ? byId.get(exercise.exerciseId) : undefined;
  const timeBased = exercise?.config.tracking === 'time';

  // Keep the screen on while training (preference).
  useEffect(() => {
    if (!prefs.keepAwake) return;
    activateKeepAwakeAsync('workout').catch(() => undefined);
    return () => {
      deactivateKeepAwake('workout').catch(() => undefined);
    };
  }, [prefs.keepAwake]);

  // End of rest: vibrate + sound once per rest; local notification for background.
  const notifiedFor = useRef<number | null>(null);
  const restEndsAt = session.rest?.endsAt ?? null;
  useEffect(() => {
    if (restEndsAt == null || paused) {
      void cancelRestNotification();
      return;
    }
    const next = nextSetLabel(session, t, f);
    void scheduleRestNotification(restEndsAt, t('workout.restNotificationTitle'), t('workout.restNotificationBody', { exercise: next ?? session.name }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restEndsAt, paused]);
  useEffect(() => {
    if (restEndsAt != null && !paused && remaining <= 0 && notifiedFor.current !== restEndsAt) {
      notifiedFor.current = restEndsAt;
      haptic('success');
      void playRestEnd();
      void cancelRestNotification();
    }
  }, [remaining, restEndsAt, paused]);

  // Countdown ticks for the last three seconds of the rest.
  const restSecondsLeft = restEndsAt != null && !paused ? Math.ceil(remaining / 1000) : null;
  useEffect(() => {
    if (restSecondsLeft != null && restSecondsLeft >= 1 && restSecondsLeft <= 3) playSound('tick');
  }, [restSecondsLeft]);

  // Previous performance of this exercise (equivalent slot first).
  const previous = useDbQuery(
    async (db) => {
      if (!exercise) return null;
      const [same] = exercise.programExerciseId ? await exerciseHistory(db, exercise.exerciseId, { programExerciseId: exercise.programExerciseId, limit: 1 }) : [];
      if (same) return same;
      const [any] = await exerciseHistory(db, exercise.exerciseId, { limit: 1 });
      return any ?? null;
    },
    [exercise?.exerciseId, exercise?.programExerciseId],
  );

  const loadLabel = (kg: number | null) => (kg == null ? null : f.weight(kg));
  const steps = useMemo(() => (exercise ? stepsFromSession(exercise.sets, set?.id ?? null, loadLabel) : []), [exercise, set?.id, f]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = (a: Parameters<typeof dispatch>[0]) => {
    dispatch(a);
  };

  const complete = (r: { reps: number; load: number | null; rir: number | null; pain: boolean }) => {
    if (!set) return;
    haptic('tap');
    playSound('set-done');
    dispatch({ type: 'completeSet', setId: set.id, reps: r.reps, load: r.load, rir: r.rir, pain: r.pain });
    toast(t('workout.setLogged'), { actionLabel: t('common.undo'), onAction: () => {
        playSound('undo');
        useWorkout.getState().undo();
      }, duration: 3500 });
  };

  const doUndo = () => {
    if (undo()) toast(t('workout.undone'));
    else toast(t('workout.nothingToUndo'));
  };

  const finish = async () => {
    setSheet(null);
    const pendingWork = session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.status === 'pending' && s.kind === 'work').length, 0);
    if (pendingWork > 0) {
      const ok = await confirmDialog({ title: t('workout.finishEarlyTitle'), body: t('workout.finishEarlyBody', { count: pendingWork }), confirmLabel: t('workout.finish') });
      if (!ok) return;
    }
    setFinishing(true);
    try {
      if (await finishWorkout()) router.replace('/summary');
    } finally {
      setFinishing(false);
    }
  };

  const discard = async () => {
    setSheet(null);
    const ok = await confirmDialog({ title: t('workout.discardTitle'), body: t('workout.discardBody'), confirmLabel: t('workout.discard'), destructive: true });
    if (!ok) return;
    await abandonWorkout();
    router.replace('/');
  };

  const pickToAdd = () => {
    setSheet(null);
    usePicker.getState().set({ multi: true, title: t('workout.addExercise'), onPick: (ids) => void addExercisesToSession(ids) });
    router.push('/exercise/pick');
  };

  const substitute = () => {
    if (!exercise) return;
    setSheet(null);
    usePicker.getState().set({
      multi: false,
      title: t('workout.substitute'),
      onPick: ([id]) => {
        const ex = id ? useLibrary.getState().byId.get(id) : undefined;
        if (!ex) return;
        dispatch({ type: 'substituteExercise', exerciseId: exercise.id, newExerciseId: ex.id, newName: exerciseName(ex, f.locale.slice(0, 2), ex.id) });
      },
    });
    router.push({ pathname: '/exercise/pick', params: { similar: exercise.exerciseId } });
  };

  const round = exercise ? circuitRound(session, session.currentExerciseIndex) : null;
  const nextPendingIndex = session.exercises.findIndex((e) => e.sets.some((s) => s.status === 'pending'));
  const prevSets = previous.data?.sets.filter((s) => s.kind === 'work' && (s.status === 'done' || s.status === 'partial')) ?? [];
  const prevText = prevSets.length
    ? prevSets.map((s) => (timeBased ? f.clock(s.actual.reps ?? 0) : String(s.actual.reps ?? 0))).join(' · ') +
      (prevSets.some((s) => s.actual.load) ? ` @ ${f.weight(Math.max(...prevSets.map((s) => s.actual.load ?? 0)))}` : '')
    : null;
  const elapsed = activeElapsedMs(session, now);
  const liveKcal = sessionKcal(sessionKcalInput(session, Math.floor(elapsed / 1000), (id) => byId.get(id)?.met ?? null), bodyOf(prefs));
  const workSets = exercise?.sets.filter((s) => s.kind === 'work') ?? [];
  const warmSets = exercise?.sets.filter((s) => s.kind === 'warmup') ?? [];
  const setLabel = set
    ? set.kind === 'warmup'
      ? t('workout.warmupOf', { n: warmSets.indexOf(set) + 1, total: warmSets.length })
      : t('workout.setOf', { n: workSets.indexOf(set) + 1, total: workSets.length })
    : '';

  return (
    <Screen
      back
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      title={session.name}
      subtitle={`${f.clock(Math.floor(elapsed / 1000))} · ${t('workout.progress', { done: progress.resolvedSets, total: progress.totalSets })}${liveKcal != null ? ` · ${t('body.kcalValue', { value: f.num(Math.round(liveKcal), 0) })}` : ''}`}
      right={
        <>
          <IconButton icon={Undo2} label={t('common.undo')} onPress={doUndo} disabled={!canUndo} testID="workout-undo" />
          <IconButton icon={paused ? Play : Pause} label={paused ? t('common.resume') : t('common.pause')} onPress={() => act({ type: paused ? 'resume' : 'pause' })} testID="workout-pause" />
          <IconButton icon={Ellipsis} label={t('workout.sessionMenu')} onPress={() => setSheet('session')} testID="workout-menu" />
        </>
      }
      contentStyle={{ paddingTop: 0 }}
    >
      <ProgressBar value={progress.ratio} height={3} />
      {saveError ? (
        <Txt variant="micro" color="danger" style={{ marginTop: space.xs }}>
          {t('workout.saveFailed')}
        </Txt>
      ) : null}

      {/* Exercise strip */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} style={{ marginHorizontal: -space.lg }}>
        {session.exercises.map((e, i) => {
          const done = e.sets.every((s) => s.status !== 'pending');
          const selected = i === session.currentExerciseIndex;
          return (
            <Pressable
              key={e.id}
              onPress={() => act({ type: 'selectExercise', index: i })}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[
                styles.stripItem,
                { borderColor: selected ? palette.accent : palette.line, backgroundColor: selected ? palette.surfaceAlt : palette.surface },
              ]}
              testID={`workout-ex-${i}`}
            >
              <Txt variant="micro" color={done ? 'accentText' : e.circuit ? 'info' : 'textSecondary'} tabular>
                {i + 1}
                {e.circuit ? ' ↻' : ''}
                {done ? ' ✓' : ''}
              </Txt>
              <Txt variant="smallStrong" numberOfLines={1} style={{ maxWidth: 140 }} color={done && !selected ? 'textSecondary' : 'text'}>
                {e.exerciseName}
              </Txt>
            </Pressable>
          );
        })}
        <Pressable onPress={pickToAdd} accessibilityRole="button" accessibilityLabel={t('workout.addExercise')} style={[styles.stripItem, styles.stripAdd, { borderColor: palette.line }]}>
          <Plus size={18} color={palette.textSecondary} />
        </Pressable>
      </ScrollView>

      {!exercise ? (
        <EmptyState title={t('workout.noExercises')} action={<Button label={t('workout.addExercise')} icon={ListPlus} onPress={pickToAdd} />} />
      ) : (
        <>
          {/* Current exercise */}
          <View style={styles.exHead}>
            <ExerciseImage exercise={meta} size={72} animate />
            <View style={{ flex: 1 }}>
              <Txt variant="heading" numberOfLines={2} accessibilityRole="header">
                {exercise.exerciseName}
              </Txt>
              <Txt variant="small" color="textSecondary" numberOfLines={1}>
                {t('workout.previous')}: {prevText ?? t('workout.previousNone')}
              </Txt>
            </View>
            <IconButton icon={Ellipsis} label={t('workout.exerciseMenu')} onPress={() => setSheet('exercise')} bordered testID="workout-ex-menu" />
          </View>

          {round ? (
            <View
              style={[styles.circuit, { borderColor: palette.info }]}
              accessibilityLabel={t('circuit.bannerA11y', { round: round.round, rounds: round.rounds, position: round.position, size: round.size })}
              testID="workout-circuit"
            >
              <Repeat size={16} color={palette.info} />
              <Txt variant="smallStrong" color="info">
                {t('circuit.round', { round: round.round, rounds: round.rounds })}
              </Txt>
              <Txt variant="small" color="textSecondary">
                · {t('circuit.position', { position: round.position, size: round.size })}
              </Txt>
            </View>
          ) : null}

          <View style={[styles.ladderBox, { backgroundColor: palette.surface, borderColor: palette.line }]}>
            <Ladder steps={steps} height={150} timeBased={timeBased} onPressStep={(i) => setEditSet(exercise.sets[i] ?? null)} testID="workout-ladder" />
          </View>
          {exercise.notes ? (
            <Txt variant="micro" color="textSecondary" style={{ marginTop: space.xs }} numberOfLines={3}>
              {exercise.notes}
            </Txt>
          ) : null}

          <View style={{ marginTop: space.lg }}>
            {paused ? (
              <View style={[styles.panel, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                <Txt variant="title">
                  {t('workout.paused')}
                </Txt>
                <Txt color="textSecondary" align="center">
                  {t('workout.pausedBody')}
                </Txt>
                <Button label={t('common.resume')} icon={Play} size="xl" full onPress={() => act({ type: 'resume' })} testID="workout-resume" />
              </View>
            ) : showRest ? (
              <RestPanel
                remainingMs={remaining}
                totalMs={session.rest ? session.rest.endsAt - session.rest.startedAt : 0}
                nextLabel={nextSetLabel(session, t, f)}
                paused={paused}
                onAdjust={(d) => act({ type: 'adjustRest', deltaSeconds: d })}
                onSkip={() => act({ type: 'skipRest' })}
              />
            ) : set ? (
              <SetEntry key={set.id} set={set} label={setLabel} timeBased={timeBased} unilateral={!!meta?.isUnilateral} onComplete={complete} />
            ) : nextPendingIndex >= 0 ? (
              <View style={[styles.panel, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                <Txt variant="heading">{t('workout.exerciseDone')}</Txt>
                <Txt color="textSecondary" align="center">
                  {t('workout.nextUp')}: {session.exercises[nextPendingIndex].exerciseName}
                </Txt>
                <Button label={t('workout.nextExercise')} icon={SkipForward} size="xl" full onPress={() => act({ type: 'selectExercise', index: nextPendingIndex })} testID="workout-next" />
                <Button label={t('workout.addSet')} icon={Plus} variant="ghost" onPress={() => act({ type: 'addSet', exerciseId: exercise.id })} />
              </View>
            ) : (
              <View style={[styles.panel, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                <Txt variant="title">
                  {t('workout.allDone')}
                </Txt>
                <Txt color="textSecondary" align="center">
                  {t('workout.allDoneBody')}
                </Txt>
                <Button label={t('workout.finish')} icon={Flag} size="xl" full onPress={finish} loading={finishing} testID="workout-finish" />
                <View style={styles.row}>
                  <Button label={t('workout.addSet')} icon={Plus} variant="secondary" onPress={() => act({ type: 'addSet', exerciseId: exercise.id })} style={{ flex: 1 }} />
                  <Button label={t('workout.addExercise')} icon={ListPlus} variant="secondary" onPress={pickToAdd} style={{ flex: 1 }} />
                </View>
              </View>
            )}
          </View>

          {set && !paused && !showRest ? (
            <View style={[styles.row, { marginTop: space.md }]}>
              <Button label={t('workout.addSet')} icon={Plus} variant="ghost" onPress={() => act({ type: 'addSet', exerciseId: exercise.id })} style={{ flex: 1 }} testID="workout-add-set" />
              <Button label={t('workout.skipSet')} icon={SkipForward} variant="ghost" onPress={() => act({ type: 'skipSet', setId: set.id })} style={{ flex: 1 }} testID="workout-skip-set" />
            </View>
          ) : null}
        </>
      )}

      {/* Session menu */}
      <Sheet visible={sheet === 'session'} onClose={() => setSheet(null)} title={session.name}>
        <ListRow title={t('workout.addExercise')} icon={ListPlus} onPress={pickToAdd} />
        <ListRow
          title={t('workout.sessionNotes')}
          icon={NotebookPen}
          onPress={() => {
            setNotes(session.notes);
            setSheet('sessionNotes');
          }}
        />
        <ListRow title={t('workout.finish')} icon={Flag} onPress={finish} testID="workout-menu-finish" />
        <ListRow title={t('workout.discard')} icon={X} destructive onPress={discard} divider={false} />
      </Sheet>

      {/* Exercise menu */}
      <Sheet visible={sheet === 'exercise' && !!exercise} onClose={() => setSheet(null)} title={exercise?.exerciseName}>
        {exercise ? (
          <>
            <ListRow title={t('workout.substitute')} icon={ArrowRightLeft} onPress={substitute} />
            <ListRow
              title={t('workout.addSet')}
              icon={Plus}
              onPress={() => {
                act({ type: 'addSet', exerciseId: exercise.id });
                setSheet(null);
              }}
            />
            <ListRow
              title={t('workout.changeRest')}
              icon={Clock}
              value={f.rest(set?.planned.restSeconds ?? exercise.config.restSeconds)}
              onPress={() => {
                setRestValue(set?.planned.restSeconds ?? exercise.config.restSeconds);
                setSheet('rest');
              }}
            />
            {!timeBased ? (
              <ListRow
                title={t('workout.changeLoad')}
                icon={Weight}
                onPress={() => {
                  setLoadValue(set?.planned.load ?? null);
                  setSheet('load');
                }}
              />
            ) : null}
            <ListRow
              title={t('workout.exerciseNotes')}
              icon={NotebookPen}
              onPress={() => {
                setNotes(exercise.notes);
                setSheet('notes');
              }}
            />
            <ListRow
              title={t('workout.viewExercise')}
              icon={Info}
              onPress={() => {
                setSheet(null);
                router.push({ pathname: '/exercise/[id]', params: { id: exercise.exerciseId } });
              }}
            />
            {exercise.sets.some((s) => s.status === 'pending') ? (
              <ListRow
                title={t('workout.skipExercise')}
                icon={SkipForward}
                onPress={() => {
                  act({ type: 'skipExercise', exerciseId: exercise.id });
                  setSheet(null);
                }}
              />
            ) : null}
            {!exercise.sets.some((s) => s.status === 'done' || s.status === 'partial') ? (
              <ListRow
                title={t('workout.removeExercise')}
                icon={Trash}
                destructive
                divider={false}
                onPress={() => {
                  act({ type: 'removeExercise', exerciseId: exercise.id });
                  setSheet(null);
                }}
              />
            ) : null}
          </>
        ) : null}
      </Sheet>

      {/* Notes */}
      <Sheet
        visible={sheet === 'notes' || sheet === 'sessionNotes'}
        onClose={() => setSheet(null)}
        title={sheet === 'notes' ? t('workout.exerciseNotes') : t('workout.sessionNotes')}
        footer={
          <Button
            label={t('common.save')}
            full
            onPress={() => {
              act({ type: 'setNotes', exerciseId: sheet === 'notes' ? exercise?.id : undefined, notes });
              setSheet(null);
            }}
          />
        }
      >
        <TextField value={notes} onChangeText={setNotes} multiline maxLength={2000} style={{ minHeight: 120 }} placeholder={t('workout.notesPlaceholder')} />
      </Sheet>

      {/* Rest for remaining sets */}
      <Sheet
        visible={sheet === 'rest'}
        onClose={() => setSheet(null)}
        title={t('workout.changeRest')}
        footer={
          <Button
            label={t('common.apply')}
            full
            onPress={() => {
              if (exercise) act({ type: 'setRestDuration', exerciseId: exercise.id, seconds: restValue });
              setSheet(null);
            }}
          />
        }
      >
        <Txt variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
          {t('workout.changeRestHint')}
        </Txt>
        <Stepper size="lg" value={restValue} min={0} max={1800} step={15} format={(v) => f.rest(v)} onChange={(v) => v != null && setRestValue(v)} />
      </Sheet>

      {/* Load for remaining sets */}
      <Sheet
        visible={sheet === 'load'}
        onClose={() => setSheet(null)}
        title={t('workout.changeLoad')}
        footer={
          <Button
            label={t('common.apply')}
            full
            onPress={() => {
              if (exercise) act({ type: 'setRemainingLoad', exerciseId: exercise.id, load: loadValue });
              setSheet(null);
            }}
          />
        }
      >
        <Stepper
          size="lg"
          label={`${t('workout.load')} (${f.unit})`}
          value={loadValue == null ? null : f.weightValue(loadValue)}
          allowNull
          min={0}
          max={f.unit === 'kg' ? 1000 : 2200}
          step={prefs.loadStep}
          decimals={2}
          format={(v) => f.num(v, 2)}
          onChange={(v) => setLoadValue(v == null ? null : f.toKg(v))}
        />
      </Sheet>

      <SetSheet
        set={editSet ? (exercise?.sets.find((s) => s.id === editSet.id) ?? null) : null}
        title={editSet ? (editSet.kind === 'warmup' ? t('sets.warmupLabel', { n: warmSets.findIndex((s) => s.id === editSet.id) + 1 }) : t('sets.setLabel', { n: workSets.findIndex((s) => s.id === editSet.id) + 1 })) : ''}
        timeBased={timeBased}
        onClose={() => setEditSet(null)}
        dispatch={act}
      />
    </Screen>
  );
}

/** "Bench press · set 3 · 8 reps @ 60 kg" for the next pending set. */
function nextSetLabel(session: WorkoutSession, t: TFunction, f: ReturnType<typeof useFormat>): string | null {
  const order = [session.currentExerciseIndex, ...session.exercises.map((_, i) => i).filter((i) => i !== session.currentExerciseIndex)];
  for (const i of order) {
    const e = session.exercises[i];
    const s = e?.sets.find((x) => x.status === 'pending');
    if (!e || !s) continue;
    const time = e.config.tracking === 'time';
    const reps = time ? f.clock(s.planned.reps) : `${s.planned.reps} ${t('common.repsUnit')}`;
    return `${e.exerciseName} · ${reps}${s.planned.load != null ? ` @ ${f.weight(s.planned.load)}` : ''}`;
  }
  return null;
}

const styles = StyleSheet.create({
  strip: { gap: space.xs, paddingHorizontal: space.lg, paddingVertical: space.md },
  stripItem: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.xs, minHeight: 44, justifyContent: 'center' },
  stripAdd: { alignItems: 'center', width: 44, paddingHorizontal: 0 },
  exHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  circuit: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.md, alignSelf: 'flex-start', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs },
  ladderBox: { marginTop: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.md },
  panel: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.md, alignItems: 'center' },
  row: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch' },
});
