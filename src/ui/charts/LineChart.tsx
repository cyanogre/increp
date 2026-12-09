import { useMemo, useState } from 'react';
import { View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { linear, nearestIndex, niceTicks } from './scale';
import type { ChartDatum } from './types';

const AXIS_W = 44;
const X_LABEL_H = 18;
const PAD = 10;

/**
 * Single-series line over time: 2 px line, a 10 % wash, end dot with a surface
 * ring and a crosshair that snaps to the nearest point on touch.
 * Points without a value are not drawn.
 */
export function LineChart({
  data,
  height = 180,
  selected,
  onSelect,
  formatTick,
  accessibilityLabel,
  zeroBased = false,
}: {
  data: ChartDatum[];
  height?: number;
  selected: number;
  onSelect: (index: number) => void;
  formatTick: (v: number) => string;
  accessibilityLabel: string;
  zeroBased?: boolean;
}) {
  const { palette } = useTheme();
  const [width, setWidth] = useState(0);
  const pts = useMemo(() => data.map((d, i) => ({ d, i })).filter((p) => p.d.value != null), [data]);
  const values = pts.map((p) => p.d.value as number);
  const ticks = values.length ? niceTicks(zeroBased ? 0 : Math.min(...values), Math.max(...values), 3) : [0, 1];
  const plotW = Math.max(0, width - AXIS_W - PAD);
  const base = height - X_LABEL_H;
  const y = linear(ticks[0], ticks[ticks.length - 1], base, PAD);
  const times = pts.map((p, k) => p.d.t ?? k);
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const x = pts.length > 1 ? linear(t0, t1, AXIS_W + PAD, AXIS_W + PAD + plotW - PAD) : () => AXIS_W + plotW / 2;
  const xs = times.map((t) => x(t));
  const sel = pts.findIndex((p) => p.i === selected);

  const line = pts.map((p, k) => `${k ? 'L' : 'M'}${xs[k]} ${y(p.d.value as number)}`).join('');
  const area = pts.length > 1 ? `${line}L${xs[xs.length - 1]} ${base}L${xs[0]} ${base}Z` : '';

  const touch = (e: GestureResponderEvent) => {
    const k = nearestIndex(xs, e.nativeEvent.locationX);
    if (k >= 0 && pts[k].i !== selected) onSelect(pts[k].i);
  };

  const showDots = pts.length <= 16;
  const labelIdx = pts.length <= 1 ? [0] : [0, pts.length - 1];

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}
      style={{ height }}
      accessible
      accessibilityLabel={accessibilityLabel}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={touch}
      onResponderMove={touch}
      onResponderTerminationRequest={() => true}
    >
      {width > 0 && pts.length > 0 ? (
        <Svg width={width} height={height} pointerEvents="none">
          {ticks.map((v) => (
            <G key={v}>
              <Line x1={AXIS_W} x2={width} y1={y(v)} y2={y(v)} stroke={palette.line} strokeWidth={1} />
              <SvgText x={AXIS_W - 6} y={y(v) + 4} fill={palette.textSecondary} fontSize={11} fontFamily={fonts.bodyMedium} textAnchor="end">
                {formatTick(v)}
              </SvgText>
            </G>
          ))}
          {area ? <Path d={area} fill={palette.chartMark} opacity={0.1} /> : null}
          {pts.length > 1 ? <Path d={line} stroke={palette.chartMark} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
          {sel >= 0 ? <Line x1={xs[sel]} x2={xs[sel]} y1={PAD} y2={base} stroke={palette.lineStrong} strokeWidth={1} /> : null}
          {pts.map((p, k) =>
            showDots || k === sel || k === pts.length - 1 ? (
              <Circle key={p.d.key} cx={xs[k]} cy={y(p.d.value as number)} r={k === sel ? 6 : 4} fill={palette.chartMark} stroke={palette.surface} strokeWidth={2} />
            ) : null,
          )}
          {labelIdx.map((k) => (
            <SvgText
              key={`x-${k}`}
              x={xs[k]}
              y={height - 4}
              fill={palette.textSecondary}
              fontSize={11}
              fontFamily={fonts.bodyMedium}
              textAnchor={pts.length === 1 ? 'middle' : k === 0 ? 'start' : 'end'}
            >
              {pts[k].d.tick}
            </SvgText>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}
