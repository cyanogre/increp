import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check, Star } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { Exercise } from '@/domain/types';
import { exerciseName } from '@/state/library';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { ExerciseImage } from '../components/ExerciseImage';
import { Txt } from '../components/Text';

export const ExerciseRow = memo(function ExerciseRow({
  exercise,
  onPress,
  onLongPress,
  favorite,
  selected,
  selectable,
  compatible = true,
  profileName,
}: {
  exercise: Exercise;
  onPress: () => void;
  onLongPress?: () => void;
  favorite?: boolean;
  selected?: boolean;
  selectable?: boolean;
  compatible?: boolean;
  profileName?: string;
}) {
  const { palette } = useTheme();
  const { t, i18n } = useTranslation();
  const name = exerciseName(exercise, i18n.language);
  const muscles = exercise.primaryMuscles.map((m) => t(`taxonomy.muscles.${m}`, { defaultValue: m })).join(', ');
  const equipment = exercise.equipment.length
    ? exercise.equipment.map((q) => t(`taxonomy.equipment.${q}`, { defaultValue: q })).join(', ')
    : t('common.bodyweight');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={selectable ? { selected: !!selected } : undefined}
      accessibilityLabel={`${name}. ${muscles}. ${equipment}`}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: palette.line }, pressed && { backgroundColor: palette.surfacePressed }]}
    >
      <ExerciseImage exercise={exercise} size={60} />
      <View style={styles.flex}>
        <Txt variant="bodyStrong" numberOfLines={2}>
          {name}
        </Txt>
        <Txt variant="small" color="textSecondary" numberOfLines={1}>
          {muscles || t('common.missingData')}
        </Txt>
        <Txt variant="micro" color={compatible ? 'textTertiary' : 'warning'} numberOfLines={1}>
          {compatible ? equipment : t('workout.unavailableEquipment', { profile: profileName ?? '' })}
        </Txt>
      </View>
      {exercise.source === 'custom' ? (
        <View style={[styles.badge, { borderColor: palette.lineStrong }]}>
          <Txt variant="micro" color="textSecondary" caps>
            {t('exercise.customBadge')}
          </Txt>
        </View>
      ) : null}
      {favorite ? <Star size={16} color={palette.accentText} fill={palette.accentText} /> : null}
      {selectable ? (
        <View style={[styles.check, { borderColor: selected ? palette.accent : palette.lineStrong, backgroundColor: selected ? palette.accent : 'transparent' }]}>
          {selected ? <Check size={16} color={palette.onAccent} strokeWidth={3} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 76 },
  flex: { flex: 1, gap: 1 },
  badge: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 5, paddingVertical: 1 },
  check: { width: 26, height: 26, borderRadius: radius.sm, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
