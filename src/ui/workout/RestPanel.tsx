import { StyleSheet, View } from 'react-native';
import { Minus, Plus, SkipForward } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { Banner } from '../illustrations/Illustration';
import { radius, space } from '../theme/tokens';
import { RestRing } from './RestRing';

/** Rest countdown with large one-hand controls. Purely presentational. */
export function RestPanel({
  remainingMs,
  totalMs,
  nextLabel,
  onAdjust,
  onSkip,
  paused,
}: {
  remainingMs: number;
  totalMs: number;
  nextLabel: string | null;
  onAdjust: (delta: number) => void;
  onSkip: () => void;
  paused: boolean;
}) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const f = useFormat();
  const seconds = Math.ceil(remainingMs / 1000);
  return (
    <View style={[styles.wrap, { backgroundColor: palette.surface, borderColor: palette.line }]} accessibilityLiveRegion="polite">
      <View style={{ alignSelf: 'stretch' }}>
        <Banner name="rest" height={96} style={{ alignSelf: 'stretch' }} />
        <View style={styles.ringOverlap}>
          <RestRing
            remainingMs={remainingMs}
            totalMs={totalMs}
            paused={paused}
            label={paused ? t('workout.paused') : t('workout.rest')}
            a11yLabel={`${t('workout.rest')}: ${f.clock(seconds)}`}
          />
        </View>
      </View>
      {nextLabel ? (
        <Txt variant="small" color="textSecondary" align="center" numberOfLines={2} style={{ marginTop: space.sm }}>
          {t('workout.nextUp')}: {nextLabel}
        </Txt>
      ) : null}
      <View style={styles.row}>
        <Button label={t('common.seconds', { count: 15 })} accessibilityLabel={t('workout.minus15')} icon={Minus} variant="secondary" size="lg" onPress={() => onAdjust(-15)} style={styles.flex} testID="rest-minus" />
        <Button label={t('common.seconds', { count: 15 })} accessibilityLabel={t('workout.plus15')} icon={Plus} variant="secondary" size="lg" onPress={() => onAdjust(15)} style={styles.flex} testID="rest-plus" />
      </View>
      <Button label={t('workout.skipRest')} icon={SkipForward} variant="primary" size="xl" full onPress={onSkip} testID="rest-skip" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, alignItems: 'center', gap: space.sm },
  ringOverlap: { marginTop: space.sm },
  row: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch', marginTop: space.sm },
  flex: { flex: 1 },
});
