import Svg, { Rect } from 'react-native-svg';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

/** Small ascending-steps glyph (one step per training day). Decorative. */
export function LadderGlyph({ seed, size = 36 }: { seed: number; size?: number }) {
  const { palette } = useTheme();
  const n = Math.max(2, Math.min(6, seed));
  const w = size / n;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {Array.from({ length: n }, (_, i) => {
          const h = (size * (i + 1)) / n;
          return <Rect key={i} x={i * w + 1} y={size - h} width={w - 2} height={h} rx={1.5} fill={i === n - 1 ? palette.accent : palette.accentMuted} />;
        })}
      </Svg>
    </View>
  );
}
