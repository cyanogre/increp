import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { Txt } from '../components/Text';

/** Same geometry as assets/brand/mark.svg (original artwork). */
export const MARK_PATH = 'M200 776V632H376V488H552V344L824 248V776Z';

export function LogoMark({ size = 28, color }: { size?: number; color?: string }) {
  const { palette } = useTheme();
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="176 224 672 576">
        <Path d={MARK_PATH} fill={color ?? palette.accent} />
      </Svg>
    </View>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <View accessible accessibilityLabel="INCREP" style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      <LogoMark size={size} />
      <Txt variant="title" style={{ fontSize: size, lineHeight: size * 1.05, letterSpacing: 1 }}>
        INCREP
      </Txt>
    </View>
  );
}
