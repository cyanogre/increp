import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, Pause } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { activeElapsedMs, sessionProgress } from '@/domain/workout';
import { useWorkout } from '@/state/workout';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { useNow } from './useNow';

export const ACTIVE_WORKOUT_BAR_HEIGHT = 60;

/** Whether a workout is open (active or paused). */
export function useHasOpenWorkout(): boolean {
  return useWorkout((s) => !!s.session && (s.session.status === 'active' || s.session.status === 'paused'));
}

/**
 * Persistent "workout in progress" bar shown above the tabs, so a minimised
 * session is always one tap away.
 */
export function ActiveWorkoutBar({ bottom }: { bottom: number }) {
  const session = useWorkout((s) => s.session);
  const open = useHasOpenWorkout();
  const { palette } = useTheme();
  const { t } = useTranslation();
  const f = useFormat();
  const router = useRouter();
  const now = useNow(open, 1000);
  if (!open || !session) return null;
  const paused = session.status === 'paused';
  const p = sessionProgress(session);
  const elapsed = f.clock(Math.floor(activeElapsedMs(session, now) / 1000));
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <Pressable
        onPress={() => router.push('/workout')}
        accessibilityRole="button"
        accessibilityLabel={`${t('workout.resumeWorkout')}: ${session.name}`}
        testID="active-workout-bar"
        style={({ pressed }) => [styles.bar, { backgroundColor: pressed ? palette.surfacePressed : palette.surfaceAlt, borderColor: palette.accent }]}
      >
        {paused ? <Pause size={16} color={palette.textSecondary} /> : <View style={[styles.dot, { backgroundColor: palette.accent }]} />}
        <View style={{ flex: 1 }}>
          <Txt variant="smallStrong" numberOfLines={1}>
            {session.name}
          </Txt>
          <Txt variant="micro" color="textSecondary" tabular numberOfLines={1}>
            {paused ? t('workout.paused') : elapsed} · {t('workout.progress', { done: p.resolvedSets, total: p.totalSets })}
          </Txt>
        </View>
        <Txt variant="label" caps color="accentText">
          {t('workout.resumeShort')}
        </Txt>
        <ChevronRight size={18} color={palette.accentText} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, paddingHorizontal: space.md, paddingBottom: space.xs },
  bar: {
    height: ACTIVE_WORKOUT_BAR_HEIGHT - space.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
