import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/ui/components/Feedback';
import { Segmented } from '@/ui/components/Inputs';
import { Screen } from '@/ui/components/Layout';
import { ExercisesTab } from '@/ui/progress/ExercisesTab';
import { HistoryTab } from '@/ui/progress/HistoryTab';
import { OverviewTab } from '@/ui/progress/OverviewTab';
import { RecordsTab } from '@/ui/progress/RecordsTab';
import { useProgressData } from '@/ui/progress/useProgressData';
import { useNow } from '@/ui/workout/useNow';
import { space } from '@/ui/theme/tokens';
import { Banner } from '@/ui/illustrations/Illustration';

type Tab = 'overview' | 'history' | 'exercises' | 'records';

export default function ProgressScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('overview');
  const data = useProgressData();
  // Minute resolution is enough for period boundaries.
  const now = useNow(true, 60_000);
  const sessions = data.data?.sessions ?? [];
  return (
    <Screen title={t('progress.title')} large testID="progress">
      <View style={{ gap: space.lg }}>
        <Banner name="progress" height={110} />
        <Segmented
          options={[
            { value: 'overview', label: t('progress.overview') },
            { value: 'history', label: t('progress.history') },
            { value: 'exercises', label: t('progress.exercisesShort') },
            { value: 'records', label: t('progress.records') },
          ]}
          value={tab}
          onChange={setTab}
          testID="progress-tabs"
        />
        {data.data && sessions.length === 0 ? (
          <EmptyState art="empty-history" title={t('progress.emptyTitle')} body={t('progress.emptyAll')} />
        ) : !data.data ? null : tab === 'overview' ? (
          <OverviewTab sessions={sessions} program={data.data.program} now={now} />
        ) : tab === 'history' ? (
          <HistoryTab sessions={sessions} now={now} />
        ) : tab === 'exercises' ? (
          <ExercisesTab sessions={sessions} />
        ) : (
          <RecordsTab sessions={sessions} />
        )}
      </View>
    </Screen>
  );
}
