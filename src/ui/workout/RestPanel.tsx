import { StyleSheet, View } from 'react-native';
import { Minus, Plus, SkipForward } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { ProgressBar } from '../components/Feedback';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { Banner } from '../illustrations/Illustration';
import { radius, space } from '../theme/tokens';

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
  const ratio = totalMs > 0 ? 1 - remainingMs / totalMs : 1;
  return (
    <View style={[styles.wrap, { backgroundColor: palette.surface, borderColor: palette.line }]} accessibilityLiveRegion="polite">
      <Banner name="rest" height={140} style={{ alignSelf: 'stretch' }} />
      <Txt variant="label" color="textSecondary">
        {paused ? t('workout.paused') : t('workout.rest')}
      </Txt>
      <Txt variant="hero" tabular accessibilityRole="timer" accessibilityLabel={`${t('workout.rest')}: ${f.clock(seconds)}`} style={{ color: seconds <= 5 ? palette.accentText : palette.text }}>
        {f.clock(seconds)}
      </Txt>
      <View style={{ alignSelf: 'stretch' }}>
        <ProgressBar value={ratio} height={6} />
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
  row: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch', marginTop: space.sm },
  flex: { flex: 1 },
});
