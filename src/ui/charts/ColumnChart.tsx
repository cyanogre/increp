import { useMemo, useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { linear, niceTicks } from './scale';
import type { ChartDatum } from './types';

const AXIS_W = 40;
const X_LABEL_H = 18;
const TOP_PAD = 8;

/** Column path: 4 px rounded data-end, square at the baseline. */
function columnPath(x: number, y: number, w: number, base: number): string {
  const h = base - y;
  const r = Math.min(4, w / 2, h);
  return `M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${base}Z`;
}

/**
 * Single-series columns over time. Thin bars (≤ 24 px) from one baseline,
 * recessive hairline grid, a few clean ticks; tapping a column selects it.
 */
export function ColumnChart({
  data,
  height = 160,
  selected,
  onSelect,
  formatTick,
  accessibilityLabel,
}: {
  data: ChartDatum[];
  height?: number;
  selected: number;
  onSelect: (index: number) => void;
  formatTick: (v: number) => string;
  accessibilityLabel: string;
}) {
  const { palette } = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const max = Math.max(0, ...data.map((d) => d.value ?? 0));
  const ticks = useMemo(() => niceTicks(0, max, 3), [max]);
  const plotW = Math.max(0, width - AXIS_W);
  const plotH = height - X_LABEL_H - TOP_PAD;
  const base = TOP_PAD + plotH;
  const y = linear(0, ticks[ticks.length - 1] || 1, base, TOP_PAD);
  const slot = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(24, slot - 2, slot * 0.62));
  const labelEvery = Math.max(1, Math.ceil(data.length / 5));

  return (
    <View onLayout={onLayout} style={{ height }} accessible accessibilityLabel={accessibilityLabel}>
      {width > 0 ? (
        <>
          <Svg width={width} height={height}>
            {ticks.map((v) => (
              <G key={v}>
                <Line x1={AXIS_W} x2={width} y1={y(v)} y2={y(v)} stroke={palette.line} strokeWidth={1} />
                <SvgText x={AXIS_W - 6} y={y(v) + 4} fill={palette.textSecondary} fontSize={11} fontFamily={fonts.bodyMedium} textAnchor="end">
                  {formatTick(v)}
                </SvgText>
              </G>
            ))}
            {data.map((d, i) => {
              const cx = AXIS_W + slot * i + slot / 2;
              const v = d.value ?? 0;
              const showLabel = i % labelEvery === 0 || i === data.length - 1;
              return (
                <G key={d.key}>
                  {v > 0 ? (
                    <Path d={columnPath(cx - barW / 2, Math.min(base - 1, y(v)), barW, base)} fill={palette.chartMark} opacity={i === selected ? 1 : 0.62} />
                  ) : null}
                  {showLabel && (i === data.length - 1 || (data.length - 1 - i) * slot > 34) ? (
                    <SvgText x={cx} y={height - 4} fill={i === selected ? palette.text : palette.textSecondary} fontSize={11} fontFamily={fonts.bodyMedium} textAnchor="middle">
                      {d.tick}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
          </Svg>
          {/* Hit targets: the whole slot, bigger than the bar. */}
          <View style={{ position: 'absolute', left: AXIS_W, top: 0, right: 0, bottom: 0, flexDirection: 'row' }}>
            {data.map((d, i) => (
              <Pressable
                key={d.key}
                style={{ flex: 1 }}
                onPress={() => onSelect(i)}
                accessibilityRole="button"
                accessibilityLabel={`${d.label}: ${d.display}`}
                accessibilityState={{ selected: i === selected }}
              />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}
