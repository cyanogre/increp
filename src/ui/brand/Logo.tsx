import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { Txt } from '../components/Text';

/** Same geometry as assets/brand/mark.svg (original artwork). */
export const MARK_PATH = 'M200 776V632H376V488H552V344L824 248V776Z';
/** Corners are rounded by stroking the shape with its own colour. */
const ROUND = 56;

export function LogoMark({ size = 28, color }: { size?: number; color?: string }) {
  const { palette } = useTheme();
  const c = color ?? palette.accent;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="148 196 728 632">
        <Path d={MARK_PATH} fill={c} stroke={c} strokeWidth={ROUND} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <View accessible accessibilityLabel="INCREP" style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.32 }}>
      <LogoMark size={size} />
      <Txt variant="display" style={{ fontSize: size, lineHeight: size * 1.2, letterSpacing: 0.5 }}>
        INCREP
      </Txt>
    </View>
  );
}
