import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { usePreventRemove, useRouter } from 'expo-router';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Ellipsis,
  Link2,
  ListPlus,
  NotebookPen,
  Plus,
  Replace,
  SlidersHorizontal,
  Trash,
  Unlink2,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { getProgram, saveProgram, sanitizeWeekPlan } from '@/data/repos/programs';
import { linkWithNext, normalizeCircuits, unlinkFromNext } from '@/domain/circuit';
import { newId } from '@/domain/ids';
import { generateLadder, hasBlockingIssues, sanitizeSetConfiguration, validateSetConfiguration } from '@/domain/ladder';
import type { Difficulty, ProgramDay, ProgramExercise, ProgramGoal, ProgramStatus, SetConfiguration, WeekModifier } from '@/domain/types';
import { habitualConfig } from '@/state/actions';
import { getDb, loadStepKg, useApp } from '@/state/app';
import { useConfigClipboard } from '@/state/clipboard';
import { exerciseName, useLibrary } from '@/state/library';
import { usePicker } from '@/state/picker';
import { Button, IconButton } from '../components/Button';
import { ExerciseImage } from '../components/ExerciseImage';
import { EmptyState, Sheet, confirmDialog, toast } from '../components/Feedback';
import { Chip, ListRow, Segmented, Stepper, TextField } from '../components/Inputs';
import { Ladder, stepsFromPlan } from '../components/Ladder';
import { Row, Screen, Section, Surface } from '../components/Layout';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { SetConfigEditor } from '../training/SetConfigEditor';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { AnalysisPanel, useProgramAnalysis } from './AnalysisPanel';
import { WeekPlanStrip } from './DayView';
import { weekPlanPreset } from '@/domain/weekPlan';
import { WeekPlanEditor } from './WeekPlanEditor';
import { ladderSummary } from './summary';

interface Draft {
  id?: string;
  templateId: string | null;
  templateVersion: number | null;
  name: string;
  description: string;
  goal: ProgramGoal;
  level: Difficulty;
  weeks: number;
  weekPlan: WeekModifier[];
  status?: ProgramStatus;
  notes: string;
  days: ProgramDay[];
}

const NO_DAYS: ProgramDay[] = [];
const GOALS: ProgramGoal[] = ['general', 'fat_loss', 'hypertrophy', 'strength', 'endurance', 'calisthenics', 'mobility'];
const LEVELS: Difficulty[] = ['beginner', 'intermediate', 'advanced'];

function emptyDay(name: string, position: number): ProgramDay {
  return { id: newId(), position, name, notes: '', exercises: [] };
}

function reindex(days: ProgramDay[]): ProgramDay[] {
  return days.map((d, i) => ({ ...d, position: i, exercises: d.exercises.map((e, j) => ({ ...e, position: j })) }));
}

function move<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length || from === to) return arr;
  const out = arr.slice();
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x);
  return out;
}

/** Move an exercise; it leaves its circuit, and circuits stay consecutive. */
function moveExercise(arr: ProgramExercise[], from: number, to: number): ProgramExercise[] {
  if (to < 0 || to >= arr.length || from === to) return arr;
  const detached = arr.map((e, i) => (i === from ? { ...e, circuit: null } : e));
  return normalizeCircuits(move(detached, from, to));
}

type ExerciseRef = { day: number; index: number };

/**
 * Visual program builder: general data, week plan (program-level
 * progression), days with ladder configurations, copy/paste of
 * configurations and a live analysis of the whole week.
 */
export function ProgramBuilder({ programId }: { programId?: string }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { palette } = useTheme();
  const f = useFormat();
  const byId = useLibrary((s) => s.byId);
  const prefs = useApp((s) => s.prefs);
  const clipboard = useConfigClipboard();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [initial, setInitial] = useState('');
  const [dayIndex, setDayIndex] = useState(0);
  const [weekSheet, setWeekSheet] = useState(false);
  const [configRef, setConfigRef] = useState<ExerciseRef | null>(null);
  const [configDraft, setConfigDraft] = useState<SetConfiguration | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [menuRef, setMenuRef] = useState<ExerciseRef | null>(null);
  const [dayMenu, setDayMenu] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [exit, setExit] = useState<null | { to: 'detail' | 'back'; id?: string }>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  // Load or create the draft.
  useEffect(() => {
    let alive = true;
    (async () => {
      let d: Draft;
      if (programId) {
        const p = await getProgram(getDb(), programId);
        if (!p) {
          if (alive) setDraft(null);
          return;
        }
        d = {
          id: p.id,
          templateId: p.templateId,
          templateVersion: p.templateVersion,
          name: p.name,
          description: p.description,
          goal: p.goal,
          level: p.level,
          weeks: p.weeks,
          weekPlan: sanitizeWeekPlan(p.weekPlan, p.weeks),
          status: p.status,
          notes: p.notes,
          days: p.days,
        };
      } else {
        d = {
          templateId: null,
          templateVersion: null,
          name: '',
          description: '',
          goal: 'general',
          level: 'beginner',
          weeks: 8,
          weekPlan: weekPlanPreset('deloadLast', 8),
          notes: '',
          days: [emptyDay(t('builder.defaultDayName', { n: 1 }), 0)],
        };
      }
      if (!alive) return;
      setDraft(d);
      setInitial(JSON.stringify(d));
    })();
    return () => {
      alive = false;
    };
  }, [programId, t]);

  const dirty = !!draft && JSON.stringify(draft) !== initial;
  const preventRemove = dirty && !exit;
  usePreventRemove(preventRemove, ({ repeat }) => {
    void confirmDialog({
      title: t('common.unsavedTitle'),
      body: t('common.unsavedBody'),
      confirmLabel: t('common.discard'),
      cancelLabel: t('common.keepEditing'),
      destructive: true,
    }).then((discard) => {
      if (discard) {
        setInitial(JSON.stringify(draft));
        setTimeout(repeat, 0);
      }
    });
  });

  // Navigate only once the guard has been released by a re-render.
  useEffect(() => {
    if (!exit || preventRemove) return;
    if (exit.to === 'detail' && exit.id) router.replace({ pathname: '/program/[id]', params: { id: exit.id } });
    else router.back();
  }, [exit, preventRemove, router]);

  const days = useMemo(() => draft?.days ?? NO_DAYS, [draft]);
  const analysis = useProgramAnalysis(days);
  const configIssues = useMemo(() => {
    const out: ExerciseRef[] = [];
    days.forEach((d, di) =>
      d.exercises.forEach((e, ei) => {
        if (hasBlockingIssues(validateSetConfiguration(e.config))) out.push({ day: di, index: ei });
      }),
    );
    return out;
  }, [days]);

  if (!draft) {
    return (
      <Screen back title={programId ? t('builder.editTitle') : t('builder.newTitle')}>
        {programId ? <EmptyState title={t('common.loading')} /> : null}
      </Screen>
    );
  }

  const update = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const setDays = (fn: (days: ProgramDay[]) => ProgramDay[]) => setDraft((d) => (d ? { ...d, days: reindex(fn(d.days)) } : d));
  const updateDay = (i: number, fn: (d: ProgramDay) => ProgramDay) => setDays((ds) => ds.map((d, j) => (j === i ? fn(d) : d)));
  const updateExercise = (ref: ExerciseRef, fn: (e: ProgramExercise) => ProgramExercise) =>
    updateDay(ref.day, (d) => ({ ...d, exercises: d.exercises.map((e, j) => (j === ref.index ? fn(e) : e)) }));

  const safeDay = Math.min(dayIndex, Math.max(0, days.length - 1));
  const day = days[safeDay];
  const nameOf = (id: string) => exerciseName(byId.get(id), i18n.language, id);
  const stepKg = loadStepKg(prefs);

  const addDay = () => {
    const n = days.length + 1;
    setDays((ds) => [...ds, emptyDay(t('builder.defaultDayName', { n }), ds.length)]);
    setDayIndex(days.length);
  };

  const duplicateDay = () => {
    if (!day) return;
    const copy: ProgramDay = {
      ...day,
      id: newId(),
      name: t('programs.copyOf', { name: day.name }),
      exercises: day.exercises.map((e) => ({ ...e, id: newId(), config: sanitizeSetConfiguration(JSON.parse(JSON.stringify(e.config))) })),
    };
    setDays((ds) => [...ds.slice(0, safeDay + 1), copy, ...ds.slice(safeDay + 1)]);
    setDayIndex(safeDay + 1);
    setDayMenu(false);
  };

  const deleteDay = async () => {
    if (!day) return;
    setDayMenu(false);
    if (day.exercises.length > 0) {
      const ok = await confirmDialog({
        title: t('builder.deleteDayTitle'),
        body: t('builder.deleteDayBody', { count: day.exercises.length }),
        confirmLabel: t('common.delete'),
        destructive: true,
      });
      if (!ok) return;
    }
    setDays((ds) => ds.filter((_, i) => i !== safeDay));
    setDayIndex(Math.max(0, safeDay - 1));
  };

  const pickExercises = () => {
    const target = safeDay;
    usePicker.getState().set({
      multi: true,
      title: t('builder.addExercise'),
      onPick: async (ids) => {
        const db = getDb();
        const added: ProgramExercise[] = [];
        for (const id of ids) {
          const ex = useLibrary.getState().byId.get(id);
          if (!ex) continue;
          added.push({ id: newId(), exerciseId: id, position: 0, notes: '', config: await habitualConfig(db, ex, useApp.getState().prefs) });
        }
        updateDay(target, (d) => ({ ...d, exercises: [...d.exercises, ...added] }));
      },
    });
    router.push('/exercise/pick');
  };

  const replaceExercise = (ref: ExerciseRef) => {
    const current = days[ref.day]?.exercises[ref.index];
    if (!current) return;
    setMenuRef(null);
    usePicker.getState().set({
      multi: false,
      title: t('builder.replace'),
      onPick: async ([id]) => {
        const ex = id ? useLibrary.getState().byId.get(id) : undefined;
        if (!ex) return;
        // Keep the ladder when the measuring mode matches; otherwise use the habitual one.
        const config = ex.tracking === current.config.tracking ? current.config : await habitualConfig(getDb(), ex, useApp.getState().prefs);
        updateExercise(ref, (e) => ({ ...e, exerciseId: ex.id, config }));
      },
    });
    router.push({ pathname: '/exercise/pick', params: { similar: current.exerciseId } });
  };

  const openConfig = (ref: ExerciseRef) => {
    const e = days[ref.day]?.exercises[ref.index];
    if (!e) return;
    setMenuRef(null);
    setConfigRef(ref);
    setConfigDraft(e.config);
    setNotesDraft(e.notes);
  };

  const closeConfig = (apply: boolean) => {
    if (apply && configRef && configDraft) {
      if (hasBlockingIssues(validateSetConfiguration(configDraft))) {
        toast(t('builder.saveError'));
        return;
      }
      const cfg = configDraft;
      const notes = notesDraft.trim();
      updateExercise(configRef, (e) => ({ ...e, config: cfg, notes }));
    }
    setConfigRef(null);
    setConfigDraft(null);
  };

  const pasteInto = (ref: ExerciseRef | 'day') => {
    const src = useConfigClipboard.getState().config;
    if (!src) {
      toast(t('builder.clipboardEmpty'));
      return;
    }
    let skipped = 0;
    const apply = (e: ProgramExercise): ProgramExercise => {
      if (e.config.tracking !== src.tracking) {
        skipped++;
        return e;
      }
      return { ...e, config: sanitizeSetConfiguration(JSON.parse(JSON.stringify(src))) };
    };
    if (ref === 'day') updateDay(safeDay, (d) => ({ ...d, exercises: d.exercises.map(apply) }));
    else updateExercise(ref, apply);
    setMenuRef(null);
    setDayMenu(false);
    toast(skipped ? t('builder.pastedSkipped', { count: skipped }) : t('builder.pasted'));
  };

  const save = async () => {
    setShowErrors(true);
    if (!draft.name.trim()) {
      toast(t('builder.nameRequired'));
      scroll.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    if (configIssues.length) {
      setDayIndex(configIssues[0].day);
      toast(t('builder.saveError'));
      return;
    }
    setSaving(true);
    try {
      const id = await saveProgram(getDb(), {
        id: draft.id,
        templateId: draft.templateId,
        templateVersion: draft.templateVersion,
        name: draft.name,
        description: draft.description,
        goal: draft.goal,
        level: draft.level,
        weeks: draft.weeks,
        weekPlan: draft.weekPlan,
        status: draft.status,
        notes: draft.notes,
        days: draft.days,
      });
      useApp.getState().touch();
      toast(t('builder.saved'));
      setExit(programId ? { to: 'back' } : { to: 'detail', id });
    } finally {
      setSaving(false);
    }
  };

  const totalSets = analysis.days.reduce((s, d) => s + d.setCount, 0);
  const menuExercise = menuRef ? days[menuRef.day]?.exercises[menuRef.index] : undefined;
  const configExercise = configRef ? days[configRef.day]?.exercises[configRef.index] : undefined;

  return (
    <Screen
      back
      title={programId ? t('builder.editTitle') : t('builder.newTitle')}
      scrollProps={{ ref: scroll } as never}
      footer={
        <View style={styles.footer}>
          <View style={{ flex: 1 }}>
            <Txt variant="smallStrong" tabular>
              {t('common.daysPerWeek', { count: days.length })} · {t('common.sets', { count: totalSets })}
            </Txt>
            <Txt variant="micro" color="textSecondary">
              {t('builder.avgSession')}: {t('common.approxMinutes', { count: Math.max(1, Math.round(analysis.averageSessionSeconds / 60)) })}
            </Txt>
          </View>
          <Button label={t('common.save')} onPress={save} loading={saving} testID="builder-save" />
        </View>
      }
    >
      {/* General data */}
      <TextField
        label={t('builder.name')}
        value={draft.name}
        onChangeText={(name) => update({ name })}
        placeholder={t('builder.namePlaceholder')}
        maxLength={80}
        error={showErrors && !draft.name.trim() ? t('builder.nameRequired') : null}
        testID="builder-name"
      />
      <View style={{ height: space.md }} />
      <TextField
        label={t('builder.description')}
        value={draft.description}
        onChangeText={(description) => update({ description })}
        multiline
        maxLength={2000}
        style={{ minHeight: 72 }}
      />

      <Section title={t('programs.fields.goal')}>
        <Row wrap gap={space.xs}>
          {GOALS.map((g) => (
            <Chip key={g} small label={t(`programs.goal.${g}`)} selected={draft.goal === g} onPress={() => update({ goal: g })} />
          ))}
        </Row>
      </Section>
      <Section title={t('programs.fields.level')}>
        <Segmented<Difficulty> value={draft.level} onChange={(level) => update({ level })} options={LEVELS.map((l) => ({ value: l, label: t(`programs.level.${l}`) }))} />
      </Section>
      <Section title={t('programs.fields.weekPlan')} action={<Button label={t('builder.editWeekPlan')} variant="ghost" icon={SlidersHorizontal} onPress={() => setWeekSheet(true)} />}>
        <Surface>
          <Stepper
            label={t('builder.weeks')}
            value={draft.weeks}
            min={1}
            max={52}
            onChange={(v) => v != null && update({ weeks: v, weekPlan: sanitizeWeekPlan(draft.weekPlan, v) })}
            testID="builder-weeks"
          />
          <View style={{ marginTop: space.md }}>
            <WeekPlanStrip plan={sanitizeWeekPlan(draft.weekPlan, draft.weeks)} onPress={() => setWeekSheet(true)} />
          </View>
        </Surface>
      </Section>

      {/* Days */}
      <Section title={t('builder.days')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayTabs}>
          {days.map((d, i) => (
            <Chip key={d.id} label={d.name || t('builder.defaultDayName', { n: i + 1 })} selected={i === safeDay} onPress={() => setDayIndex(i)} count={d.exercises.length} testID={`builder-day-${i}`} />
          ))}
          <Chip label={t('builder.addDay')} icon={Plus} onPress={addDay} testID="builder-add-day" />
        </ScrollView>

        {day ? (
          <Surface style={{ marginTop: space.md }}>
            <View style={styles.dayHead}>
              <View style={{ flex: 1 }}>
                <TextField label={t('builder.dayName')} value={day.name} maxLength={60} onChangeText={(name) => updateDay(safeDay, (d) => ({ ...d, name }))} />
              </View>
              <IconButton icon={Ellipsis} label={t('programs.dayActions')} onPress={() => setDayMenu(true)} bordered testID="builder-day-menu" />
            </View>
            {analysis.days[safeDay] ? (
              <Txt variant="small" color="textSecondary" style={{ marginTop: space.sm }}>
                {t('common.exercises', { count: day.exercises.length })} · {t('common.sets', { count: analysis.days[safeDay].setCount })} ·{' '}
                {t('common.approxMinutes', { count: Math.max(1, Math.round(analysis.days[safeDay].estimatedSeconds / 60)) })}
              </Txt>
            ) : null}

            {day.exercises.length === 0 ? (
              <Txt color="textTertiary" style={{ marginVertical: space.lg }}>
                {t('builder.emptyDay')}
              </Txt>
            ) : null}

            {day.exercises.map((pe, i) => {
              const ex = byId.get(pe.exerciseId);
              const nextPe = day.exercises[i + 1];
              const linked = !!pe.circuit && nextPe?.circuit === pe.circuit;
              const firstOfCircuit = !!pe.circuit && day.exercises[i - 1]?.circuit !== pe.circuit;
              const invalid = configIssues.some((r) => r.day === safeDay && r.index === i);
              const planned = generateLadder(pe.config, stepKg);
              return (
                <View key={pe.id} style={[pe.circuit ? styles.circuitMember : styles.exercise, { borderTopColor: palette.line, borderLeftColor: palette.info }, pe.circuit && !firstOfCircuit ? styles.circuitInner : null]}>
                  {firstOfCircuit ? (
                    <Txt variant="micro" color="info" testID={`builder-circuit-${i}`}>
                      ↻ {t('circuit.label')} · {t('circuit.rounds', { count: Math.max(...day.exercises.filter((e) => e.circuit === pe.circuit).map((e) => e.config.setCount)) })}
                    </Txt>
                  ) : null}
                  <View style={styles.exerciseHead}>
                    <ExerciseImage exercise={ex} size={44} />
                    <Pressable style={{ flex: 1 }} onPress={() => openConfig({ day: safeDay, index: i })} accessibilityRole="button" accessibilityHint={t('builder.tapToEdit')}>
                      <Txt variant="bodyStrong" numberOfLines={2}>
                        {nameOf(pe.exerciseId)}
                      </Txt>
                      <Txt variant="small" color={invalid ? 'danger' : 'textSecondary'} tabular>
                        {ladderSummary(pe.config, f, t)}
                      </Txt>
                    </Pressable>
                    <IconButton icon={Ellipsis} label={t('builder.exerciseMenu')} size={40} onPress={() => setMenuRef({ day: safeDay, index: i })} testID={`builder-ex-menu-${i}`} />
                  </View>
                  <Pressable onPress={() => openConfig({ day: safeDay, index: i })} accessibilityLabel={t('builder.tapToEdit')}>
                    <Ladder steps={stepsFromPlan(planned, (kg) => (kg == null ? null : f.weight(kg)))} compact preview height={56} timeBased={pe.config.tracking === 'time'} showLoads={false} />
                  </Pressable>
                  {pe.notes ? (
                    <Txt variant="micro" color="textTertiary" numberOfLines={2}>
                      {pe.notes}
                    </Txt>
                  ) : null}
                  {pe.circuit && !linked ? (
                    <Txt variant="micro" color="textSecondary">
                      {t('circuit.roundRestHint', { rest: f.clock(pe.config.restSeconds) })}
                    </Txt>
                  ) : null}
                  {nextPe ? (
                    <Button
                      label={linked ? t('circuit.unlink') : t('circuit.link')}
                      icon={linked ? Unlink2 : Link2}
                      variant="ghost"
                      onPress={() => updateDay(safeDay, (d) => ({ ...d, exercises: linked ? unlinkFromNext(d.exercises, i) : linkWithNext(d.exercises, i) }))}
                      accessibilityHint={t('circuit.linkHint', { a: nameOf(pe.exerciseId), b: nameOf(nextPe.exerciseId) })}
                      style={{ alignSelf: 'flex-start' }}
                      testID={`builder-link-${i}`}
                    />
                  ) : null}
                </View>
              );
            })}
            <Button label={t('builder.addExercise')} icon={ListPlus} variant="secondary" full onPress={pickExercises} style={{ marginTop: space.md }} testID="builder-add-exercise" />
          </Surface>
        ) : (
          <EmptyState title={t('programs.noDays')} action={<Button label={t('builder.addDay')} icon={Plus} onPress={addDay} />} />
        )}
      </Section>

      <Section title={t('builder.totals')}>
        <AnalysisPanel days={days} />
      </Section>

      {/* Week plan */}
      <Sheet visible={weekSheet} onClose={() => setWeekSheet(false)} title={t('builder.editWeekPlan')} footer={<Button label={t('common.done')} full onPress={() => setWeekSheet(false)} />}>
        <WeekPlanEditor plan={draft.weekPlan} weeks={draft.weeks} onChange={(weekPlan) => update({ weekPlan })} />
      </Sheet>

      {/* Ladder configuration */}
      <Sheet
        visible={!!configRef && !!configDraft}
        onClose={() => closeConfig(false)}
        title={configExercise ? nameOf(configExercise.exerciseId) : undefined}
        footer={
          <View style={styles.footer}>
            <Button label={t('common.cancel')} variant="ghost" onPress={() => closeConfig(false)} style={{ flex: 1 }} />
            <Button label={t('common.done')} onPress={() => closeConfig(true)} style={{ flex: 1 }} testID="builder-config-done" />
          </View>
        }
      >
        {configDraft ? (
          <View style={{ gap: space.md }}>
            <SetConfigEditor config={configDraft} onChange={setConfigDraft} unilateral={configExercise ? !!byId.get(configExercise.exerciseId)?.isUnilateral : false} />
            <TextField label={t('builder.notes')} value={notesDraft} onChangeText={setNotesDraft} placeholder={t('builder.notesPlaceholder')} multiline maxLength={500} />
          </View>
        ) : null}
      </Sheet>

      {/* Exercise menu */}
      <Sheet visible={!!menuRef && !!menuExercise} onClose={() => setMenuRef(null)} title={menuExercise ? nameOf(menuExercise.exerciseId) : undefined}>
        {menuRef && menuExercise ? (
          <>
            <ListRow title={t('builder.editLadder')} icon={SlidersHorizontal} onPress={() => openConfig(menuRef)} />
            <ListRow title={t('builder.notes')} icon={NotebookPen} onPress={() => openConfig(menuRef)} />
            <ListRow
              title={t('builder.copyConfig')}
              icon={ClipboardCopy}
              onPress={() => {
                clipboard.copy(menuExercise.config, nameOf(menuExercise.exerciseId));
                setMenuRef(null);
                toast(t('builder.configCopied'));
              }}
            />
            <ListRow
              title={t('builder.pasteConfig')}
              subtitle={clipboard.source ? t('builder.fromClipboard', { name: clipboard.source }) : undefined}
              icon={ClipboardPaste}
              disabled={!clipboard.config}
              onPress={() => pasteInto(menuRef)}
            />
            <ListRow title={t('builder.replace')} icon={Replace} onPress={() => replaceExercise(menuRef)} />
            <ListRow
              title={t('common.moveUp')}
              icon={ArrowUp}
              disabled={menuRef.index === 0}
              onPress={() => {
                updateDay(menuRef.day, (d) => ({ ...d, exercises: moveExercise(d.exercises, menuRef.index, menuRef.index - 1) }));
                setMenuRef(null);
              }}
            />
            <ListRow
              title={t('common.moveDown')}
              icon={ArrowDown}
              disabled={menuRef.index >= (days[menuRef.day]?.exercises.length ?? 0) - 1}
              onPress={() => {
                updateDay(menuRef.day, (d) => ({ ...d, exercises: moveExercise(d.exercises, menuRef.index, menuRef.index + 1) }));
                setMenuRef(null);
              }}
            />
            {days.length > 1 ? (
              <ListRow
                title={t('builder.copyToDay')}
                icon={Copy}
                onPress={() => {
                  const src = menuExercise;
                  const next = (menuRef.day + 1) % days.length;
                  updateDay(next, (d) => ({ ...d, exercises: [...d.exercises, { ...src, id: newId(), circuit: null, config: sanitizeSetConfiguration(JSON.parse(JSON.stringify(src.config))) }] }));
                  setMenuRef(null);
                  toast(t('builder.copiedToDay', { name: days[next].name }));
                }}
              />
            ) : null}
            <ListRow
              title={t('common.remove')}
              icon={Trash}
              destructive
              onPress={() => {
                const ref = menuRef;
                const removed = menuExercise;
                updateDay(ref.day, (d) => ({ ...d, exercises: normalizeCircuits(d.exercises.filter((_, j) => j !== ref.index)) }));
                setMenuRef(null);
                toast(t('builder.removed', { name: nameOf(removed.exerciseId) }), {
                  actionLabel: t('common.undo'),
                  onAction: () =>
                    updateDay(ref.day, (d) => {
                      const ex = d.exercises.slice();
                      ex.splice(ref.index, 0, { ...removed, circuit: null });
                      return { ...d, exercises: ex };
                    }),
                });
              }}
            />
          </>
        ) : null}
      </Sheet>

      {/* Day menu */}
      <Sheet visible={dayMenu} onClose={() => setDayMenu(false)} title={day?.name}>
        <ListRow title={t('builder.copyDay')} icon={Copy} onPress={duplicateDay} />
        <ListRow
          title={t('builder.pasteConfigAll')}
          subtitle={clipboard.source ? t('builder.fromClipboard', { name: clipboard.source }) : undefined}
          icon={ClipboardPaste}
          disabled={!clipboard.config || !day?.exercises.length}
          onPress={() => pasteInto('day')}
        />
        <ListRow
          title={t('builder.moveDayLeft')}
          icon={ArrowLeft}
          disabled={safeDay === 0}
          onPress={() => {
            setDays((ds) => move(ds, safeDay, safeDay - 1));
            setDayIndex(safeDay - 1);
            setDayMenu(false);
          }}
        />
        <ListRow
          title={t('builder.moveDayRight')}
          icon={ArrowRight}
          disabled={safeDay >= days.length - 1}
          onPress={() => {
            setDays((ds) => move(ds, safeDay, safeDay + 1));
            setDayIndex(safeDay + 1);
            setDayMenu(false);
          }}
        />
        <ListRow title={t('builder.deleteDay')} icon={Trash} destructive onPress={deleteDay} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dayTabs: { gap: space.xs, paddingVertical: space.xs },
  dayHead: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  exercise: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, marginTop: space.md, gap: space.sm },
  circuitMember: { borderTopWidth: StyleSheet.hairlineWidth, borderLeftWidth: 3, paddingLeft: space.md, paddingTop: space.md, marginTop: space.md, gap: space.sm },
  circuitInner: { borderTopWidth: 0, marginTop: 0 },
  exerciseHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  radius: { borderRadius: radius.md },
});
