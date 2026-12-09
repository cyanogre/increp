import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Txt } from '../components/Text';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import type { ChartDatum } from './types';

/**
 * Frame for a chart: title, optional controls, a readout of the selected
 * point (value first), the chart, an optional note and a data-table view so no
 * value depends on touching the chart.
 */
export function ChartCard({
  title,
  controls,
  data,
  selected,
  note,
  children,
  testID,
}: {
  title: string;
  controls?: ReactNode;
  data: ChartDatum[];
  selected: number;
  note?: string;
  children: ReactNode;
  testID?: string;
}) {
  const { palette } = useTheme();
  const { t } = useTranslation();
  const [table, setTable] = useState(false);
  const point = data[selected];
  return (
    <View testID={testID} style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <Txt variant="label" caps color="textSecondary">
        {title}
      </Txt>
      {controls}
      <View style={styles.readout} accessibilityLiveRegion="polite">
        <Txt variant="title">{point ? point.display : '—'}</Txt>
        <Txt variant="small" color="textSecondary" numberOfLines={1} style={{ flexShrink: 1 }}>
          {point?.label ?? ''}
        </Txt>
      </View>
      {children}
      {note ? (
        <Txt variant="micro" color="textTertiary">
          {note}
        </Txt>
      ) : null}
      <Pressable onPress={() => setTable((v) => !v)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start' }}>
        <Txt variant="smallStrong" color="accentText">
          {table ? t('progress.hideData') : t('progress.showData')}
        </Txt>
      </Pressable>
      {table ? (
        <View style={{ gap: 2 }}>
          {[...data].reverse().map((d) => (
            <View key={d.key} style={[styles.row, { borderBottomColor: palette.line }]}>
              <Txt variant="small" color="textSecondary" style={{ flex: 1 }} numberOfLines={1}>
                {d.label}
              </Txt>
              <Txt variant="smallStrong" tabular>
                {d.value == null ? '—' : d.display}
              </Txt>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, padding: space.lg, gap: space.sm },
  readout: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  row: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, gap: space.md },
});
