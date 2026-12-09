import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Archive,
  ArchiveRestore,
  Copy,
  Ellipsis,
  FileUp,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  SkipForward,
  Trash,
  Zap,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { getTemplate, tr } from '@/content/programs';
import { deleteProgram, duplicateProgram, getProgram, restartProgram, setProgramPosition } from '@/data/repos/programs';
import { changeProgramStatus, exportProgram, hasOpenSession, startProgramDay } from '@/state/actions';
import { getDb, useApp } from '@/state/app';
import { Button, IconButton } from '@/ui/components/Button';
import { EmptyState, ProgressBar, Sheet, Tag, confirmDialog, toast } from '@/ui/components/Feedback';
import { ListRow } from '@/ui/components/Inputs';
import { Screen, Section, Surface } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { useDbQuery } from '@/ui/hooks/useDbQuery';
import { AnalysisPanel } from '@/ui/programs/AnalysisPanel';
import { adaptToEquipmentFlow } from '@/ui/programs/adapt';
import { DayView, WeekPlanStrip, weekModifierText } from '@/ui/programs/DayView';
import { space } from '@/ui/theme/tokens';

export default function ProgramDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const q = useDbQuery((db) => getProgram(db, id), [id]);
  const [menu, setMenu] = useState(false);
  const [dayMenu, setDayMenu] = useState<number | null>(null);
  const [starting, setStarting] = useState(false);
  const p = q.data;

  if (!p) {
    return (
      <Screen back title={t('programs.title')}>
        {q.loading ? null : <EmptyState title={t('programs.notFound')} />}
      </Screen>
    );
  }

  const template = getTemplate(p.templateId);
  const week = Math.min(Math.max(1, p.currentWeek), p.weeks);
  const mod = p.weekPlan[week - 1];
  const perWeek = Math.max(1, p.days.length);
  const progress = p.status === 'completed' ? 1 : ((week - 1) * perWeek + p.currentDayIndex) / (p.weeks * perWeek);
  const tone = p.status === 'active' ? 'accent' : p.status === 'completed' ? 'info' : 'neutral';

  const start = async (dayIndex: number) => {
    if (hasOpenSession()) {
      const go = await confirmDialog({ title: t('programs.sessionOpenTitle'), body: t('programs.sessionOpenBody'), confirmLabel: t('today.resumeCta') });
      if (go) router.push('/workout');
      return;
    }
    if (p.days[dayIndex]?.exercises.length === 0) {
      toast(t('builder.emptyDay'));
      return;
    }
    setStarting(true);
    try {
      if (p.status === 'draft' || p.status === 'paused') await changeProgramStatus(p.id, 'active');
      await startProgramDay(p, dayIndex);
      router.push('/workout');
    } finally {
      setStarting(false);
    }
  };

  const act = async (fn: () => Promise<void>) => {
    setMenu(false);
    await fn();
    useApp.getState().touch();
  };

  const actions = [
    { key: 'edit', icon: Pencil, label: t('programs.actions.edit'), run: async () => router.push({ pathname: '/program/edit/[id]', params: { id: p.id } }) },
    p.status === 'active'
      ? { key: 'pause', icon: Pause, label: t('programs.actions.pause'), run: () => changeProgramStatus(p.id, 'paused') }
      : p.status !== 'archived'
        ? {
            key: 'activate',
            icon: Zap,
            label: t('programs.actions.activate'),
            run: async () => {
              await changeProgramStatus(p.id, 'active');
              toast(t('programs.activated'));
            },
          }
        : null,
    {
      key: 'duplicate',
      icon: Copy,
      label: t('programs.actions.duplicate'),
      run: async () => {
        const nid = await duplicateProgram(getDb(), p.id, t('programs.copyOf', { name: p.name }));
        router.push({ pathname: '/program/[id]', params: { id: nid } });
      },
    },
    {
      key: 'restart',
      icon: RotateCcw,
      label: t('programs.actions.restart'),
      run: async () => {
        const ok = await confirmDialog({ title: t('programs.confirm.restartTitle'), body: t('programs.confirm.restartBody'), confirmLabel: t('programs.actions.restart') });
        if (ok) await restartProgram(getDb(), p.id);
      },
    },
    {
      key: 'export',
      icon: FileUp,
      label: t('programs.actions.export'),
      run: async () => {
        await exportProgram(p);
        toast(t('programs.exported'));
      },
    },
    p.status === 'archived'
      ? { key: 'unarchive', icon: ArchiveRestore, label: t('programs.actions.unarchive'), run: () => changeProgramStatus(p.id, 'paused') }
      : { key: 'archive', icon: Archive, label: t('programs.actions.archive'), run: () => changeProgramStatus(p.id, 'archived') },
    {
      key: 'delete',
      icon: Trash,
      label: t('programs.actions.delete'),
      destructive: true,
      run: async () => {
        const ok = await confirmDialog({ title: t('programs.confirm.deleteTitle'), body: t('programs.confirm.deleteBody'), confirmLabel: t('common.delete'), destructive: true });
        if (!ok) return;
        await deleteProgram(getDb(), p.id);
        router.back();
      },
    },
  ].filter(Boolean) as { key: string; icon: typeof Pencil; label: string; destructive?: boolean; run: () => Promise<void> }[];

  const current = p.days[p.currentDayIndex] ? p.currentDayIndex : 0;

  return (
    <Screen
      back
      title={t('programs.title')}
      right={<IconButton icon={Ellipsis} label={t('programs.menu')} onPress={() => setMenu(true)} testID="program-menu" />}
    >
      <View style={styles.titleRow}>
        <Tag label={t(`programs.status.${p.status}`)} tone={tone} />
        <Txt variant="label" color="textSecondary">
          {t(`programs.goal.${p.goal}`)} · {t(`programs.level.${p.level}`)}
        </Txt>
      </View>
      <Txt variant="display" accessibilityRole="header">
        {p.name}
      </Txt>
      {p.description ? (
        <Txt color="textSecondary" style={{ marginTop: space.xs }}>
          {p.description}
        </Txt>
      ) : null}

      {p.days.length === 0 ? (
        <Section first>
          <EmptyState
            title={t('programs.noDays')}
            action={<Button label={t('programs.actions.edit')} icon={Pencil} onPress={() => router.push({ pathname: '/program/edit/[id]', params: { id: p.id } })} />}
          />
        </Section>
      ) : (
        <>
          <Section title={t('programs.position')}>
            <Surface>
              <Txt variant="heading">
                {t('today.weekOf', { week, weeks: p.weeks })} · {t('today.dayOf', { day: current + 1, days: p.days.length })}
              </Txt>
              {mod ? (
                <Txt variant="small" color="textSecondary">
                  {t(`programs.weekKind.${mod.kind}`)} — {weekModifierText(t, mod)}
                </Txt>
              ) : null}
              <View style={{ marginTop: space.md }}>
                <ProgressBar value={progress} />
              </View>
              <View style={{ marginTop: space.md }}>
                <WeekPlanStrip plan={p.weekPlan} current={week} />
              </View>
            </Surface>
          </Section>

          {p.status !== 'completed' && p.status !== 'archived' ? (
            <Section title={t('today.next')}>
              <DayView
                day={p.days[current]}
                index={current}
                current
                footer={<Button label={t('today.start')} icon={Play} size="lg" full onPress={() => start(current)} loading={starting} testID="program-start" />}
              />
            </Section>
          ) : (
            <Section>
              <Surface>
                <Txt variant="heading">{t(`programs.status.${p.status}`)}</Txt>
                <Txt color="textSecondary">{t('programs.finishedBody')}</Txt>
                <View style={{ marginTop: space.md, gap: space.sm }}>
                  <Button label={t('programs.actions.restart')} icon={RotateCcw} variant="secondary" onPress={() => act(async () => restartProgram(getDb(), p.id))} />
                </View>
              </Surface>
            </Section>
          )}

          <Section title={t('programs.fields.days')}>
            <View style={{ gap: space.md }}>
              {p.days.map((d, i) => (
                <DayView
                  key={d.id}
                  day={d}
                  index={i}
                  right={<IconButton icon={Ellipsis} label={t('programs.dayActions')} size={36} onPress={() => setDayMenu(i)} />}
                />
              ))}
            </View>
          </Section>

          <Section title={t('builder.totals')}>
            <AnalysisPanel days={p.days} onAdapt={() => void adaptToEquipmentFlow(p.id, t)} />
          </Section>
        </>
      )}

      {template ? (
        <Section title={t('programs.templateBadge')}>
          <Surface>
            <Txt variant="bodyStrong">{tr(template.name, i18n.language)}</Txt>
            <Txt variant="small" color="textSecondary">
              {tr(template.strategy, i18n.language)}
            </Txt>
            <Button
              label={t('programs.viewTemplate')}
              variant="ghost"
              onPress={() => router.push({ pathname: '/template/[id]', params: { id: template.id } })}
              style={{ alignSelf: 'flex-start', marginTop: space.sm }}
            />
          </Surface>
        </Section>
      ) : null}

      <Sheet visible={menu} onClose={() => setMenu(false)} title={p.name}>
        {actions.map((a) => (
          <ListRow key={a.key} title={a.label} icon={a.icon} destructive={a.destructive} onPress={() => act(a.run)} testID={`program-action-${a.key}`} />
        ))}
      </Sheet>

      <Sheet visible={dayMenu != null} onClose={() => setDayMenu(null)} title={dayMenu != null ? p.days[dayMenu]?.name : undefined}>
        <ListRow
          title={t('programs.actions.startDay')}
          icon={Play}
          onPress={() => {
            const i = dayMenu!;
            setDayMenu(null);
            void start(i);
          }}
        />
        <ListRow
          title={t('programs.actions.setPosition')}
          subtitle={t('programs.setPositionHint')}
          icon={SkipForward}
          onPress={async () => {
            const i = dayMenu!;
            setDayMenu(null);
            await setProgramPosition(getDb(), p.id, week, i);
            useApp.getState().touch();
            toast(t('programs.positionSet'));
          }}
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.xs },
});
