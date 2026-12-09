import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { performedExercises } from '@/domain/stats';
import type { WorkoutSession } from '@/domain/types';
import { normalizeText } from '@/domain/search';
import { useLibrary } from '@/state/library';
import { ExerciseImage } from '../components/ExerciseImage';
import { EmptyState } from '../components/Feedback';
import { ListRow, TextField } from '../components/Inputs';
import { Surface } from '../components/Layout';
import { useFormat } from '../format';
import { space } from '../theme/tokens';

/** Exercises with recorded work, most recent first; opens their evolution. */
export function ExercisesTab({ sessions }: { sessions: WorkoutSession[] }) {
  const { t } = useTranslation();
  const f = useFormat();
  const router = useRouter();
  const byId = useLibrary((s) => s.byId);
  const [q, setQ] = useState('');
  const all = useMemo(() => performedExercises(sessions), [sessions]);
  const nq = normalizeText(q);
  const list = nq ? all.filter((e) => normalizeText(e.name).includes(nq)) : all;
  if (all.length === 0) return <EmptyState title={t('progress.noData')} body={t('progress.emptyAll')} />;
  return (
    <View style={{ gap: space.md }}>
      <TextField value={q} onChangeText={setQ} placeholder={t('progress.searchExercise')} />
      <Surface padded={false}>
        {list.map((e, i) => (
          <ListRow
            key={e.exerciseId}
            title={e.name}
            subtitle={`${t('common.sessions', { count: e.sessions })} · ${f.relativeDay(e.lastDate)}`}
            left={<ExerciseImage exercise={byId.get(e.exerciseId)} size={40} />}
            chevron
            divider={i < list.length - 1}
            onPress={() => router.push({ pathname: '/stats/[id]', params: { id: e.exerciseId } })}
            testID={`stats-ex-${i}`}
          />
        ))}
      </Surface>
    </View>
  );
}
