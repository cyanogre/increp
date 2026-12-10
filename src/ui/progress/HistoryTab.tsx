import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { activityDays, dayKey, sessionTotals } from '@/domain/stats';
import type { WorkoutSession } from '@/domain/types';
import { Chip } from '../components/Inputs';
import { Surface } from '../components/Layout';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import { MonthCalendar } from './MonthCalendar';
import { dayStamps } from '@/domain/rpg';
import { useRecordCounts } from '../rpg/useCharacter';

/** Calendar of trained days + every completed session, newest first. */
export function HistoryTab({ sessions, now }: { sessions: WorkoutSession[]; now: number }) {
  const { t } = useTranslation();
  const f = useFormat();
  const [month, setMonth] = useState(now);
  const [day, setDay] = useState<number | null>(null);
  const activity = useMemo(() => activityDays(sessions), [sessions]);
  const records = useRecordCounts().data;
  const stamps = useMemo(() => dayStamps(sessions, (id) => records?.get(id) ?? 0), [sessions, records]);
  const monthKey = (ts: number) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${d.getMonth()}`;
  };
  const trainedThisMonth = [...activity.keys()].filter((k) => {
    const [y, m] = k.split('-').map(Number);
    const d = new Date(month);
    return y === d.getFullYear() && m - 1 === d.getMonth();
  }).length;
  const list = day == null ? sessions : sessions.filter((s) => dayKey(s.startedAt) === dayKey(day));
  const groups: { key: string; title: string; items: WorkoutSession[] }[] = [];
  for (const s of list) {
    const k = monthKey(s.startedAt);
    let g = groups[groups.length - 1];
    if (!g || g.key !== k) {
      g = { key: k, title: new Intl.DateTimeFormat(f.locale, { month: 'long', year: 'numeric' }).format(s.startedAt), items: [] };
      groups.push(g);
    }
    g.items.push(s);
  }

  return (
    <View style={{ gap: space.lg }}>
      <Surface>
        <MonthCalendar
          month={month}
          onMonthChange={setMonth}
          activity={activity}
          stamps={stamps}
          range={day != null ? { from: day, to: day } : null}
          onDayPress={(d) => setDay(activity.has(dayKey(d)) && day !== d ? d : null)}
          maxDate={now}
          today={now}
          testID="history-cal"
        />
        <Txt variant="small" color="textSecondary" align="center" style={{ marginTop: space.sm }}>
          {t('progress.trainedDays', { count: trainedThisMonth })}
        </Txt>
      </Surface>

      {day != null ? (
        <View style={{ flexDirection: 'row' }}>
          <Chip label={f.date(day, 'medium')} icon={X} selected onPress={() => setDay(null)} />
        </View>
      ) : null}

      {groups.map((g) => (
        <View key={g.key} style={{ gap: space.xs }}>
          <Txt variant="label" color="textSecondary">
            {g.title}
          </Txt>
          <Surface padded={false}>
            {g.items.map((s, i) => (
              <SessionRow key={s.id} session={s} divider={i < g.items.length - 1} />
            ))}
          </Surface>
        </View>
      ))}
    </View>
  );
}

export function SessionRow({ session, divider }: { session: WorkoutSession; divider?: boolean }) {
  const { palette } = useTheme();
  const f = useFormat();
  const { t } = useTranslation();
  const router = useRouter();
  const tot = sessionTotals(session);
  const parts = [f.duration(tot.durationMs / 1000), t('common.sets', { count: tot.sets })];
  if (tot.volume > 0) parts.push(f.volume(tot.volume));
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: session.id } })}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line }, pressed && { backgroundColor: palette.surfacePressed }]}
      testID={`session-${session.id}`}
    >
      <View style={styles.date}>
        <Txt variant="micro" color="textSecondary">
          {f.weekday(session.startedAt).replace('.', '')}
        </Txt>
        <Txt variant="number" tabular>
          {new Date(session.startedAt).getDate()}
        </Txt>
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong" numberOfLines={1}>
          {session.name}
        </Txt>
        <Txt variant="small" color="textSecondary" numberOfLines={1}>
          {parts.join(' · ')}
        </Txt>
      </View>
      <ChevronRight size={18} color={palette.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 60 },
  date: { width: 40, alignItems: 'center' },
});
