import { memo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

/**
 * Seigaiha (blue-sea waves), a traditional Japanese pattern in the public
 * domain, drawn here from scratch: rows of concentric arcs, each row covering
 * the one above. Decorative only; keep `opacity` low behind content.
 */
function SeigaihaImpl({
  width,
  height,
  color,
  background,
  radius = 18,
  rings = 4,
  opacity = 1,
  style,
}: {
  width: number;
  height: number;
  color?: string;
  background?: string;
  radius?: number;
  rings?: number;
  opacity?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useTheme();
  const stroke = color ?? palette.lineStrong;
  const fill = background ?? palette.surface;
  const rowStep = radius / 2;
  const rows = Math.ceil(height / rowStep) + 2;
  const cols = Math.ceil(width / (radius * 2)) + 2;
  const waves: { cx: number; cy: number; key: string }[] = [];
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 ? radius : 0;
    for (let c = -1; c < cols; c++) waves.push({ cx: c * radius * 2 + offset, cy: r * rowStep, key: `${r}-${c}` });
  }
  const ringStep = radius / rings;
  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[{ width, height, overflow: 'hidden', opacity }, style]}>
      <Svg width={width} height={height}>
        {waves.map((w) => (
          <G key={w.key}>
            <Circle cx={w.cx} cy={w.cy} r={radius} fill={fill} stroke={stroke} strokeWidth={1.2} />
            {Array.from({ length: rings - 1 }, (_, i) => (
              <Circle key={i} cx={w.cx} cy={w.cy} r={radius - ringStep * (i + 1)} fill="none" stroke={stroke} strokeWidth={1.2} />
            ))}
          </G>
        ))}
      </Svg>
    </View>
  );
}

export const Seigaiha = memo(SeigaihaImpl);

/**
 * Hanko-style seal used to mark personal records: a double ring with a short
 * label, slightly rotated like a real stamp. Decorative (the surrounding text
 * already says "record"), so hidden from screen readers.
 */
/** Drawn seal marks (paths, so they never depend on a font having the glyph). */
const GLYPHS = {
  // Brush tick.
  check: 'M19 34 C23 37 26 40 28.5 44 C33 34 39 26 46 20',
  // Five-point star.
  star: 'M32 17 L36 27.5 L47 28 L38.5 35 L41.5 46 L32 40 L22.5 46 L25.5 35 L17 28 L28 27.5 Z',
  // Closed loop with an arrow head: a circuit.
  loop: 'M44 30 A12 12 0 1 1 38 21.5 M38 21.5 L37 15.5 M38 21.5 L43.5 19.5',
} as const;
export type HankoGlyph = keyof typeof GLYPHS;

export function Hanko({ size = 40, label = 'PR', glyph, color, rotate = -10, style }: { size?: number; label?: string; glyph?: HankoGlyph; color?: string; rotate?: number; style?: StyleProp<ViewStyle> }) {
  const { palette } = useTheme();
  const c = color ?? palette.accentText;
  const fontSize = label.length > 2 ? 20 : 26;
  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[{ width: size, height: size, transform: [{ rotate: `${rotate}deg` }] }, style]}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Circle cx={32} cy={32} r={29} fill="none" stroke={c} strokeWidth={3.5} />
        <Circle cx={32} cy={32} r={23.5} fill="none" stroke={c} strokeWidth={1.5} />
        {glyph ? (
          <Path d={GLYPHS[glyph]} fill={glyph === 'star' ? c : 'none'} stroke={c} strokeWidth={glyph === 'star' ? 1.5 : 4.5} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <SvgText x={32} y={32 + fontSize * 0.36} fill={c} fontSize={fontSize} fontFamily={fonts.display} textAnchor="middle">
            {label}
          </SvgText>
        )}
      </Svg>
    </View>
  );
}
