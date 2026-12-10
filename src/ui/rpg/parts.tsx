import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { ATTRIBUTES, type AttributeInfo, type Belt, type Character, type LevelInfo, type StampId } from '@/domain/rpg';
import { Txt } from '../components/Text';
import { Hanko, type HankoGlyph } from '../decor/Decor';
import { COMPOSITED, useJelly } from '../motion/jelly';
import { useTheme } from '../theme/ThemeProvider';
import { fonts, radius, space } from '../theme/tokens';

export function rankLabel(t: TFunction, level: LevelInfo): string {
  return t(level.rank.kind === 'kyu' ? 'rpg.kyu' : 'rpg.dan', { n: level.rank.n });
}

/** Gummy progress bar: fills with an overshooting spring from `from` to `value`. */
export function XpBar({ value, from, height = 12, delay = 0, label }: { value: number; from?: number; height?: number; delay?: number; label?: string }) {
  const { palette, reduceMotion } = useTheme();
  const v = Math.max(0, Math.min(1, value));
  const w = useSharedValue(reduceMotion ? v : Math.max(0, Math.min(1, from ?? 0)));
  useEffect(() => {
    w.value = reduceMotion ? v : withDelay(delay, withSpring(v, { damping: 9, stiffness: 90, mass: 0.9 }));
  }, [delay, reduceMotion, v, w]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1.04, w.value)) * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
      style={[styles.track, { height, backgroundColor: palette.line, borderRadius: height / 2 }]}
    >
      <Animated.View style={[{ height, backgroundColor: palette.accent, borderRadius: height / 2 }, COMPOSITED, fill]}>
        {/* Soft highlight: the "gummy" shine on top of the fill. */}
        <View style={[styles.shine, { backgroundColor: palette.onAccent, height: Math.max(2, height * 0.28), borderRadius: height }]} />
      </Animated.View>
    </View>
  );
}

/** Belt knot: band, knot and two tails, in the belt's colour. */
export function BeltBadge({ belt, size = 56 }: { belt: Belt; size?: number }) {
  const { palette } = useTheme();
  const c = palette.belts[belt];
  // The white belt needs a darker edge to read on light paper.
  const edge = belt === 'white' || belt === 'black' ? palette.textSecondary : palette.lineStrong;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: size, height: size * 0.8 }}>
      <Svg width={size} height={size * 0.8} viewBox="0 0 70 56">
        <Rect x={3} y={14} width={64} height={13} rx={5} fill={c} stroke={edge} strokeWidth={1.5} />
        <Path d="M30 24 L19 50 L28 52 L35 30 Z" fill={c} stroke={edge} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d="M40 24 L52 49 L43 52 L35 30 Z" fill={c} stroke={edge} strokeWidth={1.5} strokeLinejoin="round" />
        <Rect x={26} y={10} width={18} height={21} rx={5} fill={c} stroke={edge} strokeWidth={1.5} />
        {belt === 'black' ? <Rect x={47} y={16} width={10} height={9} rx={2} fill={palette.accent} /> : null}
      </Svg>
    </View>
  );
}

/** Compact level card for Today; opens the full path. */
export function LevelCard({ character }: { character: Character }) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const router = useRouter();
  const jelly = useJelly(0.5);
  const { level } = character;
  return (
    <Animated.View style={[COMPOSITED, jelly.style]}>
      <Pressable
        onPress={() => router.push('/character')}
        onPressIn={jelly.pressIn}
        onPressOut={jelly.pressOut}
        accessibilityRole="button"
        accessibilityLabel={`${t('rpg.title')}: ${t('rpg.level', { n: level.level })}, ${rankLabel(t, level)}, ${t('rpg.xpOf', { into: level.into, span: level.span })}`}
        style={({ pressed }) => [styles.card, { backgroundColor: pressed ? palette.surfacePressed : palette.surface, borderColor: palette.line }]}
        testID="level-card"
      >
        <BeltBadge belt={level.belt} size={54} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.rowBetween}>
            <Txt variant="bodyStrong">
              {t('rpg.level', { n: level.level })} · {rankLabel(t, level)}
            </Txt>
            <Txt variant="micro" color="textSecondary" tabular>
              {t('rpg.xpOf', { into: level.into, span: level.span })}
            </Txt>
          </View>
          <XpBar value={level.ratio} height={10} />
          <Txt variant="micro" color="textSecondary">
            {t('rpg.stampsCount', { count: Object.keys(character.stamps).length })}
          </Txt>
        </View>
        <ChevronRight size={18} color={palette.textTertiary} />
      </Pressable>
    </Animated.View>
  );
}

/**
 * Hexagon of the six attributes. Decorative summary: the same numbers are
 * listed right below it (table view for screen readers).
 */
export function AttributeHex({ attributes, size = 240 }: { attributes: AttributeInfo[]; size?: number }) {
  const { t } = useTranslation();
  const { palette, reduceMotion } = useTheme();
  const grow = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (!reduceMotion) grow.value = withSpring(1, { damping: 7, stiffness: 70 });
  }, [grow, reduceMotion]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: 0.6 + 0.4 * grow.value }], opacity: Math.min(1, grow.value * 1.5) }));
  const cx = 120;
  const cy = 118;
  const R = 78;
  const max = Math.max(5, ...attributes.map((a) => a.level + a.ratio));
  const pt = (i: number, r: number) => {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / ATTRIBUTES.length;
    return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)] as const;
  };
  const ring = (f: number) => ATTRIBUTES.map((_, i) => pt(i, R * f).join(',')).join(' ');
  const shape = attributes.map((a, i) => pt(i, R * Math.max(0.08, (a.level + a.ratio) / max)).join(',')).join(' ');
  return (
    <Animated.View accessible={false} importantForAccessibility="no-hide-descendants" style={[{ alignSelf: 'center', width: size, height: size }, COMPOSITED, pop]}>
      <Svg width={size} height={size} viewBox="0 0 240 240">
        {[1, 0.66, 0.33].map((f) => (
          <Polygon key={f} points={ring(f)} fill={f === 1 ? palette.surfaceAlt : 'none'} stroke={palette.line} strokeWidth={1} />
        ))}
        {ATTRIBUTES.map((_, i) => {
          const [x, y] = pt(i, R);
          return <Line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={palette.line} strokeWidth={1} />;
        })}
        <Polygon points={shape} fill={palette.accent} fillOpacity={0.28} stroke={palette.accent} strokeWidth={2.5} strokeLinejoin="round" />
        {attributes.map((a, i) => {
          const [x, y] = pt(i, R * Math.max(0.08, (a.level + a.ratio) / max));
          return <Circle key={a.key} cx={x} cy={y} r={4} fill={palette.accent} />;
        })}
        {attributes.map((a, i) => {
          const [x, y] = pt(i, R + 22);
          return (
            <G key={`l-${a.key}`}>
              <SvgText x={x} y={y - 2} fill={palette.textSecondary} fontSize={11} fontFamily={fonts.bodySemi} textAnchor="middle">
                {t(`rpg.attr.${a.key}`)}
              </SvgText>
              <SvgText x={x} y={y + 12} fill={palette.text} fontSize={13} fontFamily={fonts.display} textAnchor="middle">
                {a.level}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </Animated.View>
  );
}

const STAMP_GLYPH: Record<StampId, HankoGlyph | string> = {
  first_session: 'check',
  sessions_10: '10',
  sessions_50: '50',
  sessions_100: '100',
  first_ladder: 'check',
  ladders_25: '25',
  first_circuit: 'loop',
  first_record: 'star',
  records_10: 'star',
  reps_1000: '1K',
  reps_10000: '10K',
  weeks_4: '4',
  weeks_12: '12',
  first_dan: 'star',
};

export function StampSeal({ id, earned, size = 56 }: { id: StampId; earned: boolean; size?: number }) {
  const { palette } = useTheme();
  const g = STAMP_GLYPH[id];
  const glyph = g === 'check' || g === 'loop' || g === 'star' ? (g as HankoGlyph) : undefined;
  return (
    <View style={{ opacity: earned ? 1 : 0.28 }}>
      <Hanko size={size} glyph={glyph} label={glyph ? undefined : g} color={earned ? palette.accentText : palette.textTertiary} rotate={earned ? -8 : 0} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden', alignSelf: 'stretch' },
  shine: { position: 'absolute', top: 2, left: 6, right: 6, opacity: 0.35 },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm },
});
