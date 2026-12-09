import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt } from './Text';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';

/** Label + headline value (+ optional hint). Recorded values only. */
export function StatTile({ label, value, hint, testID }: { label: string; value: string; hint?: string; testID?: string }) {
  const { palette } = useTheme();
  return (
    <View testID={testID} style={[styles.tile, { backgroundColor: palette.surface, borderColor: palette.line }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Txt variant="label" color="textSecondary" caps numberOfLines={1}>
        {label}
      </Txt>
      <Txt variant="title" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
      {hint ? (
        <Txt variant="micro" color="textTertiary" numberOfLines={1}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

/** Wrapping grid of stat tiles. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  tile: { flexBasis: '30%', flexGrow: 1, minWidth: 100, borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
