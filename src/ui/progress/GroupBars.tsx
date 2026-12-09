import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MUSCLE_GROUPS, type MuscleGroup } from '@/domain/taxonomy';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';

/**
 * Meter list: one row per muscle group (name, bar, value), largest first.
 * Bars share one baseline so groups compare exactly.
 */
export function GroupBars({
  values,
  format,
  secondary,
}: {
  values: Partial<Record<MuscleGroup, number>>;
  format?: (v: number) => string;
  /** Optional second figure per group (e.g. weekly frequency). */
  secondary?: (g: MuscleGroup) => string | null;
}) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const f = useFormat();
  const rows = MUSCLE_GROUPS.map((g) => ({ g, v: values[g] ?? 0 }))
    .filter((r) => r.v > 0)
    .sort((a, b) => b.v - a.v);
  const max = Math.max(1, ...rows.map((r) => r.v));
  return (
    <View style={{ gap: space.sm }}>
      {rows.map(({ g, v }) => {
        const value = format ? format(v) : f.num(v, 1);
        const extra = secondary?.(g);
        return (
          <View key={g} style={styles.row} accessible accessibilityLabel={`${t(`taxonomy.groups.${g}`)}: ${value}${extra ? `, ${extra}` : ''}`}>
            <Txt variant="small" style={styles.label} numberOfLines={1}>
              {t(`taxonomy.groups.${g}`)}
            </Txt>
            <View style={[styles.track, { backgroundColor: palette.surfaceAlt }]}>
              <View style={[styles.fill, { width: `${(v / max) * 100}%`, backgroundColor: palette.chartMark }]} />
            </View>
            <View style={styles.values}>
              <Txt variant="smallStrong" tabular>
                {value}
              </Txt>
              {extra ? (
                <Txt variant="micro" color="textSecondary" tabular>
                  {extra}
                </Txt>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Legend for the muscle heat scale (low → high, plus "no work"). */
export function HeatLegend() {
  const { t } = useTranslation();
  const { palette } = useTheme();
  return (
    <View style={styles.legend} accessible accessibilityLabel={t('progress.heatLegend')}>
      <View style={[styles.swatch, { backgroundColor: palette.surfacePressed }]} />
      <Txt variant="micro" color="textSecondary">
        {t('progress.heatNone')}
      </Txt>
      <View style={{ width: space.md }} />
      <Txt variant="micro" color="textSecondary">
        {t('progress.heatLow')}
      </Txt>
      {palette.heat.slice(1).map((c) => (
        <View key={c} style={[styles.swatch, { backgroundColor: c }]} />
      ))}
      <Txt variant="micro" color="textSecondary">
        {t('progress.heatHigh')}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: { width: 92 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  values: { width: 64, alignItems: 'flex-end' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'center', flexWrap: 'wrap' },
  swatch: { width: 14, height: 10, borderRadius: radius.sm / 2 },
});
