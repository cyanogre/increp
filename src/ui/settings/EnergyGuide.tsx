import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Preferences } from '@/data/repos/preferences';
import { bodyOf, energyGuide } from '@/domain/body';
import { Txt } from '@/ui/components/Text';
import { useFormat } from '@/ui/format';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { radius, space } from '@/ui/theme/tokens';

/**
 * Daily energy estimate from the body profile, training days and goal:
 * resting and maintenance kcal, a goal range and protein. Labelled as an
 * estimate, with a note to adjust it from real weight changes.
 */
export function EnergyGuide({ prefs }: { prefs: Preferences }) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const f = useFormat();
  const g = energyGuide(bodyOf(prefs), prefs.daysPerWeek, prefs.goal);
  if (!g) {
    return (
      <Txt variant="small" color="textSecondary" testID="energy-missing">
        {t('body.energyMissing')}
      </Txt>
    );
  }
  const kcal = (v: number) => t('body.kcalValue', { value: f.num(v, 0) });
  const range = (r: { min: number; max: number }) => t('body.rangeValue', { min: f.num(r.min, 0), max: f.num(r.max, 0) });
  const rows: [string, string, boolean?][] = [
    [t('body.resting'), kcal(g.restingKcal)],
    [t('body.maintenance'), kcal(g.maintenanceKcal), !g.targetKcal],
  ];
  if (g.targetKcal) rows.push([prefs.goal === 'fat_loss' ? t('body.targetFatLoss') : t('body.targetMuscle'), range(g.targetKcal), true]);
  rows.push([t('body.protein'), t('body.proteinValue', { min: g.proteinGrams.min, max: g.proteinGrams.max })]);
  return (
    <View style={[styles.box, { backgroundColor: palette.surfaceAlt, borderColor: palette.line }]} testID="energy-guide">
      <Txt variant="label">{t('body.energyTitle')}</Txt>
      {rows.map(([label, value, strong]) => (
        <View key={label} style={styles.row}>
          <Txt variant="small" color="textSecondary" style={styles.flex}>
            {label}
          </Txt>
          <Txt variant={strong ? 'bodyStrong' : 'small'} color={strong ? 'accentText' : 'text'} tabular>
            {value}
          </Txt>
        </View>
      ))}
      <Txt variant="micro" color="textSecondary">
        {prefs.daysPerWeek ? t('body.energyNote', { days: prefs.daysPerWeek }) : t('body.energyNoteNoDays')}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: space.xs, marginTop: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 28 },
  flex: { flex: 1 },
});
