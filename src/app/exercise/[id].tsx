import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ban, Copy, Pencil, Play, Plus, Star, Trash } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { deleteCustomExercise, getExerciseDefault, isCustomId, setExcluded, setExerciseDefault, setFavorite } from '@/data/repos/exercises';
import { loadPrograms } from '@/data/repos/programs';
import { bestRecords } from '@/data/repos/records';
import { exerciseHistory } from '@/data/repos/sessions';
import { generateLadder, hasBlockingIssues, validateSetConfiguration } from '@/domain/ladder';
import { findAlternatives, findVariants } from '@/domain/libraryFilter';
import type { SetConfiguration } from '@/domain/types';
import { addExerciseToProgramDay, addExercisesToSession, hasOpenSession, habitualConfig, reloadLibrary, startFreeWorkout } from '@/state/actions';
import { getDb, loadStepKg, useActiveProfile, useApp } from '@/state/app';
import { exerciseText, useLibrary } from '@/state/library';
import { BodyMap } from '@/ui/components/BodyMap';
import { Button, IconButton } from '@/ui/components/Button';
import { ExerciseImage } from '@/ui/components/ExerciseImage';
import { EmptyState, Sheet, Tag, confirmDialog, toast } from '@/ui/components/Feedback';
import { ListRow } from '@/ui/components/Inputs';
import { Ladder, stepsFromPlan } from '@/ui/components/Ladder';
import { Row, Screen, Section, Surface } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { useFormat } from '@/ui/format';
import { useDbQuery } from '@/ui/hooks/useDbQuery';
import { ExerciseRow } from '@/ui/library/ExerciseRow';
import { SetConfigEditor } from '@/ui/training/SetConfigEditor';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { space } from '@/ui/theme/tokens';

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { palette } = useTheme();
  const f = useFormat();
  const exercise = useLibrary((s) => s.byId.get(id));
  const all = useLibrary((s) => s.exercises);
  const favorites = useApp((s) => s.favorites);
  const exclusions = useApp((s) => s.exclusions);
  const prefs = useApp((s) => s.prefs);
  const profile = useActiveProfile();
  const [configOpen, setConfigOpen] = useState(false);
  const [draft, setDraft] = useState<SetConfiguration | null>(null);
  const [programSheet, setProgramSheet] = useState(false);

  const data = useDbQuery(
    async (db) => {
      if (!exercise) return null;
      const [history, records, saved, programs] = await Promise.all([
        exerciseHistory(db, exercise.id, { limit: 6 }),
        bestRecords(db, exercise.id),
        getExerciseDefault(db, exercise.id),
        loadPrograms(db, { statuses: ['draft', 'active', 'paused'] }),
      ]);
      return { history, records, config: saved ?? (await habitualConfig(db, exercise, prefs)), custom: !!saved, programs };
    },
    [exercise?.id],
  );

  const ctx = useMemo(() => ({ favorites, exclusions, available: new Set(profile?.equipment ?? []) }), [favorites, exclusions, profile]);
  const alternatives = useMemo(() => (exercise ? findAlternatives(exercise, all, ctx, 8) : []), [exercise, all, ctx]);
  const variants = useMemo(() => (exercise ? findVariants(exercise, all).slice(0, 8) : []), [exercise, all]);

  if (!exercise) {
    return (
      <Screen back title={t('library.title')}>
        <EmptyState title={t('library.noResults')} />
      </Screen>
    );
  }

  const text = exerciseText(exercise, i18n.language);
  const name = text.name || exercise.id;
  const isFav = favorites.has(exercise.id);
  const isExcluded = exclusions.has(exercise.id);
  const custom = isCustomId(exercise.id);
  const muscleValues: Record<string, number> = {};
  exercise.secondaryMuscles.forEach((m) => (muscleValues[m] = 0.45));
  exercise.primaryMuscles.forEach((m) => (muscleValues[m] = 1));
  const missing = [
    !text.description && t('exercise.description'),
    text.instructions.length === 0 && t('exercise.instructions'),
    exercise.primaryMuscles.length === 0 && t('exercise.musclesPrimary'),
    !exercise.difficulty && t('exercise.difficulty'),
    !exercise.category && t('exercise.category'),
    !exercise.images.start && !exercise.images.main && !exercise.images.customUri && t('customExercise.image'),
  ].filter(Boolean) as string[];
  const hasPeak = !!exercise.images.peak && !exercise.images.customUri;

  const toggleFav = async () => {
    await setFavorite(getDb(), exercise.id, !isFav);
    await useApp.getState().refreshLists();
  };
  const toggleExclude = async () => {
    await setExcluded(getDb(), exercise.id, !isExcluded);
    await useApp.getState().refreshLists();
  };
  const trainNow = async () => {
    if (hasOpenSession()) await addExercisesToSession([exercise.id]);
    else await startFreeWorkout([exercise.id]);
    router.push('/workout');
  };
  const saveConfig = async () => {
    if (!draft || hasBlockingIssues(validateSetConfiguration(draft))) return;
    await setExerciseDefault(getDb(), exercise.id, draft);
    useApp.getState().touch();
    setConfigOpen(false);
    toast(t('common.done'));
  };
  const remove = async () => {
    const ok = await confirmDialog({ title: t('exercise.deleteCustom'), body: t('exercise.deleteCustomBody'), confirmLabel: t('common.delete'), destructive: true });
    if (!ok) return;
    await deleteCustomExercise(getDb(), exercise.id);
    await reloadLibrary();
    router.back();
  };

  const cfg = data.data?.config;
  const cfgSets = cfg ? generateLadder(cfg, loadStepKg(prefs)) : [];

  return (
    <Screen
      back
      title={name}
      right={<IconButton icon={Star} label={isFav ? t('exercise.unfavorite') : t('exercise.favorite')} active={isFav} onPress={toggleFav} />}
    >
      <View style={styles.images}>
        <ExerciseImage exercise={exercise} pose="start" width={hasPeak ? '49%' : '100%'} height={hasPeak ? 170 : 220} label={`${name} · ${t('exercise.poseStart')}`} />
        {hasPeak ? <ExerciseImage exercise={exercise} pose="peak" width="49%" height={170} label={`${name} · ${t('exercise.posePeak')}`} /> : null}
      </View>
      <Txt variant="title" style={{ marginTop: space.lg }} accessibilityRole="header">
        {name}
      </Txt>
      {text.aliases.length ? (
        <Txt variant="small" color="textSecondary">
          {t('exercise.aliases')}: {text.aliases.join(', ')}
        </Txt>
      ) : null}
      <Row wrap gap={space.xs} style={{ marginTop: space.sm }}>
        {custom ? <Tag label={t('exercise.customBadge')} tone="info" /> : null}
        {exercise.category ? <Tag label={t(`taxonomy.categories.${exercise.category}`)} /> : null}
        {exercise.difficulty ? <Tag label={t(`taxonomy.difficulty.${exercise.difficulty}`)} /> : null}
        {exercise.mechanic ? <Tag label={t(`taxonomy.mechanic.${exercise.mechanic}`)} /> : null}
        {exercise.forceType ? <Tag label={t(`taxonomy.forceType.${exercise.forceType}`)} /> : null}
        {exercise.isUnilateral ? <Tag label={t('exercise.unilateral')} /> : null}
        {exercise.tracking === 'time' ? <Tag label={t('exercise.trackingTime')} /> : null}
        {isExcluded ? <Tag label={t('exercise.exclude')} tone="warning" /> : null}
      </Row>
      <Row style={{ marginTop: space.lg }}>
        <Button label={t('exercise.trainNow')} icon={Play} onPress={trainNow} style={styles.flex} />
        <Button label={t('exercise.addToProgram')} icon={Plus} variant="secondary" onPress={() => setProgramSheet(true)} style={styles.flex} />
      </Row>

      <Section title={t('exercise.musclesPrimary')}>
        <Surface style={{ alignItems: 'center' }}>
          <BodyMap values={muscleValues} width={280} />
          <View style={styles.muscleLists}>
            <Txt variant="bodyStrong">{exercise.primaryMuscles.map((m) => t(`taxonomy.muscles.${m}`)).join(', ') || t('common.missingData')}</Txt>
            {exercise.secondaryMuscles.length ? (
              <Txt variant="small" color="textSecondary">
                {t('exercise.musclesSecondary')}: {exercise.secondaryMuscles.map((m) => t(`taxonomy.muscles.${m}`)).join(', ')}
              </Txt>
            ) : null}
          </View>
        </Surface>
      </Section>

      <Section title={t('exercise.equipment')}>
        <Txt>{exercise.equipment.length ? exercise.equipment.map((q) => t(`taxonomy.equipment.${q}`)).join(', ') : t('common.bodyweight')}</Txt>
        {exercise.bodyPart ? (
          <Txt variant="small" color="textSecondary">
            {t('exercise.bodyPart')}: {t(`taxonomy.bodyParts.${exercise.bodyPart}`)}
          </Txt>
        ) : null}
      </Section>

      {text.description ? (
        <Section title={t('exercise.description')}>
          <Txt>{text.description}</Txt>
        </Section>
      ) : null}
      {text.instructions.length ? (
        <Section title={t('exercise.instructions')}>
          {text.instructions.map((s, i) => (
            <View key={i} style={styles.step}>
              <Txt variant="number" color="accentText" style={styles.stepNum}>
                {i + 1}
              </Txt>
              <Txt style={styles.flex}>{s}</Txt>
            </View>
          ))}
        </Section>
      ) : null}
      {text.tips.length ? (
        <Section title={t('exercise.tips')}>
          {text.tips.map((s, i) => (
            <Txt key={i} color="textSecondary" style={{ marginBottom: space.xs }}>
              — {s}
            </Txt>
          ))}
        </Section>
      ) : null}

      <Section title={t('exercise.habitual')} action={<Button label={t('common.edit')} variant="quiet" icon={Pencil} onPress={() => { setDraft(cfg ?? null); setConfigOpen(true); }} />}>
        {cfg ? (
          <Surface>
            <Ladder steps={stepsFromPlan(cfgSets, (kg) => (kg == null ? null : f.weight(kg)))} compact preview height={70} timeBased={cfg.tracking === 'time'} />
            <Txt variant="small" color="textSecondary" style={{ marginTop: space.sm }}>
              {t('sets.formula', { start: cfg.startReps, inc: cfg.repIncrement })} · {t('common.sets', { count: cfg.setCount })} · {t('sets.rest')} {f.rest(cfg.restSeconds)}
            </Txt>
            <Txt variant="micro" color="textTertiary">
              {t('exercise.habitualHint')}
            </Txt>
          </Surface>
        ) : null}
      </Section>

      <Section title={t('exercise.records')}>
        {data.data?.records.length ? (
          data.data.records.map((r) => (
            <ListRow
              key={r.id}
              title={t(`progress.recordTypes.${r.type}`)}
              subtitle={`${f.relativeDay(r.achievedAt)}${r.estimated ? ` · ${t('common.estimated')}` : ''}`}
              value={recordValue(r.type, r.value, r.reps, f)}
            />
          ))
        ) : (
          <Txt color="textSecondary">{t('exercise.noHistory')}</Txt>
        )}
      </Section>

      {data.data?.history.length ? (
        <Section title={t('exercise.history')}>
          {data.data.history.map((h) => {
            const work = h.sets.filter((s) => s.kind === 'work' && (s.status === 'done' || s.status === 'partial'));
            return (
              <ListRow
                key={h.sessionId}
                title={f.relativeDay(h.date)}
                subtitle={work.map((s) => `${s.actual.reps ?? 0}${s.actual.load ? `×${f.num(f.weightValue(s.actual.load), 2)}` : ''}`).join(' · ')}
                onPress={() => router.push({ pathname: '/session/[id]', params: { id: h.sessionId } })}
                chevron
              />
            );
          })}
        </Section>
      ) : null}

      {variants.length ? (
        <Section title={t('exercise.variants')}>
          {variants.map((e) => (
            <ExerciseRow key={e.id} exercise={e} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })} />
          ))}
        </Section>
      ) : null}
      <Section title={t('exercise.alternatives')}>
        {profile ? (
          <Txt variant="small" color="textSecondary" style={{ marginBottom: space.xs }}>
            {t('exercise.alternativesHint', { profile: profile.name })}
          </Txt>
        ) : null}
        {alternatives.map((e) => (
          <ExerciseRow key={e.id} exercise={e} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })} />
        ))}
      </Section>

      {missing.length ? (
        <Section title={t('common.missingData')}>
          <Txt variant="small" color="textSecondary">
            {t('exercise.incomplete', { fields: missing.join(', ') })}
          </Txt>
        </Section>
      ) : null}

      <Section>
        <View style={{ gap: space.sm }}>
          {custom ? (
            <>
              <Button label={t('exercise.editCustom')} icon={Pencil} variant="secondary" onPress={() => router.push({ pathname: '/exercise/edit', params: { id: exercise.id } })} />
              <Button label={t('exercise.deleteCustom')} icon={Trash} variant="danger" onPress={remove} />
            </>
          ) : (
            <Button label={t('exercise.createBasedOn')} icon={Copy} variant="secondary" onPress={() => router.push({ pathname: '/exercise/edit', params: { basedOn: exercise.id } })} />
          )}
          <Button label={isExcluded ? t('exercise.include') : t('exercise.exclude')} icon={Ban} variant="ghost" onPress={toggleExclude} />
          {isExcluded ? (
            <Txt variant="small" color="textSecondary">
              {t('exercise.excludedNote')}
            </Txt>
          ) : null}
        </View>
        <Txt variant="micro" color="textTertiary" style={{ marginTop: space.lg }}>
          {custom ? t('exercise.source', { source: t('taxonomy.source.custom') }) : `${t('exercise.sourceRepdb')} · ${exercise.sourceId ?? ''}`}
        </Txt>
      </Section>

      <Sheet
        visible={configOpen}
        onClose={() => setConfigOpen(false)}
        title={t('exercise.habitual')}
        footer={<Button label={t('common.save')} size="lg" full onPress={saveConfig} disabled={!draft || hasBlockingIssues(validateSetConfiguration(draft))} />}
      >
        {draft ? <SetConfigEditor config={draft} onChange={setDraft} unilateral={exercise.isUnilateral} /> : null}
      </Sheet>

      <Sheet visible={programSheet} onClose={() => setProgramSheet(false)} title={t('exercise.addToProgram')}>
        {data.data?.programs.length ? (
          data.data.programs.map((p) => (
            <View key={p.id} style={{ marginBottom: space.md }}>
              <Txt variant="label" color="textSecondary" caps>
                {p.name}
              </Txt>
              {p.days.map((d) => (
                <ListRow
                  key={d.id}
                  title={d.name}
                  subtitle={t('common.exercises', { count: d.exercises.length })}
                  icon={Plus}
                  onPress={async () => {
                    await addExerciseToProgramDay(p.id, d.id, exercise.id);
                    setProgramSheet(false);
                    toast(`${name} → ${p.name} · ${d.name}`);
                  }}
                />
              ))}
            </View>
          ))
        ) : (
          <EmptyState title={t('programs.emptyMine')} action={<Button label={t('programs.newProgram')} onPress={() => { setProgramSheet(false); router.push('/program/new'); }} />} />
        )}
      </Sheet>
      <View style={{ height: space.xl, backgroundColor: palette.bg }} />
    </Screen>
  );
}

export function recordValue(type: string, value: number, reps: number | null, f: ReturnType<typeof useFormat>): string {
  switch (type) {
    case 'max_reps':
      return String(value);
    case 'max_duration':
      return f.clock(value);
    case 'best_set_volume':
    case 'session_volume':
      return f.volume(value);
    default:
      return `${f.weight(value)}${reps ? ` × ${reps}` : ''}`;
  }
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  images: { flexDirection: 'row', justifyContent: 'space-between' },
  muscleLists: { alignSelf: 'stretch', gap: space.xs, marginTop: space.sm },
  step: { flexDirection: 'row', gap: space.md, marginBottom: space.sm },
  stepNum: { width: 22 },
});
