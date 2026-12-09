import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { allBestRecords } from '@/data/repos/records';
import type { PersonalRecord, RecordType, WorkoutSession } from '@/domain/types';
import { exerciseName, useLibrary } from '@/state/library';
import { EmptyState } from '../components/Feedback';
import { Surface } from '../components/Layout';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useDbQuery } from '../hooks/useDbQuery';
import { recordValue } from '../progression/text';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';

const ORDER: RecordType[] = ['max_load', 'e1rm', 'max_reps', 'max_duration', 'best_set_volume', 'session_volume'];

/** Current best of each record type per exercise. Only you vs. you. */
export function RecordsTab({ sessions }: { sessions: WorkoutSession[] }) {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const router = useRouter();
  const { palette } = useTheme();
  const byId = useLibrary((s) => s.byId);
  const q = useDbQuery((db) => allBestRecords(db), []);
  const names = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of sessions) for (const e of s.exercises) if (!m.has(e.exerciseId)) m.set(e.exerciseId, e.exerciseName);
    return m;
  }, [sessions]);
  const groups = useMemo(() => {
    const map = new Map<string, PersonalRecord[]>();
    for (const r of q.data ?? []) map.set(r.exerciseId, [...(map.get(r.exerciseId) ?? []), r]);
    return [...map.entries()]
      .map(([id, recs]) => ({ id, recs: recs.sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type)), last: Math.max(...recs.map((r) => r.achievedAt)) }))
      .sort((a, b) => b.last - a.last);
  }, [q.data]);

  if (q.data && groups.length === 0) return <EmptyState art="empty-records" title={t('progress.noRecords')} />;
  return (
    <View style={{ gap: space.md }}>
      {groups.map((g) => (
        <Surface key={g.id} style={{ gap: space.sm }}>
          <Pressable onPress={() => router.push({ pathname: '/stats/[id]', params: { id: g.id } })} accessibilityRole="button" hitSlop={6}>
            <Txt variant="bodyStrong" numberOfLines={1}>
              {names.get(g.id) ?? exerciseName(byId.get(g.id), i18n.language, g.id)}
            </Txt>
          </Pressable>
          {g.recs.map((r) => (
            <Pressable
              key={r.type}
              onPress={() => router.push({ pathname: '/session/[id]', params: { id: r.sessionId } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, { borderTopColor: palette.line }, pressed && { backgroundColor: palette.surfacePressed }]}
            >
              <View style={{ flex: 1 }}>
                <Txt variant="small">
                  {t(`progress.recordTypes.${r.type}`)}
                  {r.estimated ? <Txt variant="micro" color="textTertiary">{`  ${t('common.estimate')}`}</Txt> : null}
                </Txt>
                <Txt variant="micro" color="textSecondary">
                  {f.date(r.achievedAt, 'medium')}
                  {r.type !== 'max_reps' && r.reps && r.load ? ` · ${r.reps} × ${f.weight(r.load)}` : ''}
                </Txt>
              </View>
              <Txt variant="number" tabular>
                {recordValue(r.type, r.value, f)}
              </Txt>
            </Pressable>
          ))}
        </Surface>
      ))}
      <Txt variant="micro" color="textTertiary">
        {t('progress.e1rmNote')}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
