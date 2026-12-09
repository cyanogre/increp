import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FileDown, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { loadPrograms } from '@/data/repos/programs';
import type { ProgramGoal } from '@/domain/types';
import { importProgramFromFile } from '@/state/actions';
import { useActiveProfile } from '@/state/app';
import { Button, IconButton } from '@/ui/components/Button';
import { EmptyState, toast } from '@/ui/components/Feedback';
import { Chip, Segmented } from '@/ui/components/Inputs';
import { Screen, Section } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { useDbQuery } from '@/ui/hooks/useDbQuery';
import { ProgramCard, TemplateCard } from '@/ui/programs/cards';
import { useTemplateInfos } from '@/ui/programs/useTemplates';
import { space } from '@/ui/theme/tokens';
import { Banner } from '@/ui/illustrations/Illustration';

type Tab = 'official' | 'mine' | 'archived';
const GOALS: ProgramGoal[] = ['general', 'hypertrophy', 'strength', 'endurance', 'calisthenics'];

export default function ProgramsTab() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const profile = useActiveProfile();
  const [tab, setTab] = useState<Tab>('official');
  const [goal, setGoal] = useState<ProgramGoal | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const [compatibleOnly, setCompatibleOnly] = useState(false);
  const infos = useTemplateInfos(i18n.language);
  const programs = useDbQuery((db) => loadPrograms(db), []);

  const templates = useMemo(
    () =>
      infos.filter(
        (i) =>
          (!goal || i.template.goal === goal) &&
          (!days || i.template.daysPerWeek === days) &&
          (!compatibleOnly || i.compatible !== false),
      ),
    [infos, goal, days, compatibleOnly],
  );
  const mine = (programs.data ?? []).filter((p) => p.status !== 'archived');
  const archived = (programs.data ?? []).filter((p) => p.status === 'archived');
  const order = { active: 0, paused: 1, draft: 2, completed: 3, archived: 4 } as const;
  mine.sort((a, b) => order[a.status] - order[b.status] || b.updatedAt - a.updatedAt);

  const doImport = async () => {
    try {
      const res = await importProgramFromFile();
      if (!res) return;
      toast(res.missingExercises.length ? t('programs.importMissing', { count: res.missingExercises.length }) : t('programs.imported'));
      router.push({ pathname: '/program/[id]', params: { id: res.id } });
    } catch {
      toast(t('programs.importInvalid'));
    }
  };

  return (
    <Screen
      title={t('programs.title')}
      large
      right={
        <>
          <IconButton icon={FileDown} label={t('programs.import')} bordered onPress={doImport} testID="programs-import" />
          <IconButton icon={Plus} label={t('programs.newProgram')} bordered onPress={() => router.push('/program/new')} testID="programs-new" />
        </>
      }
    >
      <Banner name="programs" height={110} style={{ marginBottom: space.md }} />
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'official', label: t('programs.official') },
          { value: 'mine', label: t('programs.mine') },
          { value: 'archived', label: t('programs.archived') },
        ]}
      />

      {tab === 'official' ? (
        <>
          <View style={styles.filters}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <Chip small label={t('common.all')} selected={!goal} onPress={() => setGoal(null)} />
              {GOALS.map((g) => (
                <Chip key={g} small label={t(`programs.goal.${g}`)} selected={goal === g} onPress={() => setGoal(goal === g ? null : g)} />
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {profile ? (
                <Chip small label={t('programs.filterByEquipment', { profile: profile.name })} selected={compatibleOnly} onPress={() => setCompatibleOnly(!compatibleOnly)} />
              ) : null}
              {[2, 3, 4, 5].map((d) => (
                <Chip key={d} small label={t('common.daysPerWeek', { count: d })} selected={days === d} onPress={() => setDays(days === d ? null : d)} />
              ))}
            </ScrollView>
          </View>
          <Txt variant="micro" color="textSecondary" style={{ marginBottom: space.sm }}>
            {t('programs.templateNote')}
          </Txt>
          <View style={styles.list}>
            {templates.map((info) => (
              <TemplateCard key={info.template.id} info={info} onPress={() => router.push({ pathname: '/template/[id]', params: { id: info.template.id } })} />
            ))}
            {templates.length === 0 ? <EmptyState title={t('programs.noTemplateMatches')} /> : null}
          </View>
        </>
      ) : null}

      {tab === 'mine' ? (
        <Section first>
          <View style={styles.list}>
            {mine.map((p) => (
              <ProgramCard key={p.id} program={p} onPress={() => router.push({ pathname: '/program/[id]', params: { id: p.id } })} />
            ))}
          </View>
          {mine.length === 0 && !programs.loading ? (
            <EmptyState
              mascot="rest"
              title={t('programs.emptyMine')}
              body={t('programs.emptyMineBody')}
              action={
                <View style={{ gap: space.sm }}>
                  <Button label={t('programs.official')} variant="secondary" onPress={() => setTab('official')} />
                  <Button label={t('programs.newProgram')} icon={Plus} onPress={() => router.push('/program/new')} />
                </View>
              }
            />
          ) : null}
        </Section>
      ) : null}

      {tab === 'archived' ? (
        <Section first>
          <View style={styles.list}>
            {archived.map((p) => (
              <ProgramCard key={p.id} program={p} onPress={() => router.push({ pathname: '/program/[id]', params: { id: p.id } })} />
            ))}
          </View>
          {archived.length === 0 && !programs.loading ? <EmptyState title={t('programs.emptyArchived')} /> : null}
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { gap: space.xs, marginTop: space.lg, marginBottom: space.md, marginHorizontal: -space.lg },
  chipRow: { gap: space.xs, paddingHorizontal: space.lg },
  list: { gap: space.md },
});
