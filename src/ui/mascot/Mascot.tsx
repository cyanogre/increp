import { memo, useEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { paintAttrs, poses, RIM, type ArtNode, type Layer, type Pose, type PoseName } from './art';

/**
 * The INCREP puppy (original artwork, see art.ts).
 *
 * Each pose is a stack of SVG layers; animated layers live in their own
 * Animated.View so motion runs as native transforms driven by a single clock.
 * A light "sticker" edge sits under everything so the dark character reads on
 * both themes. With reduced motion (system or app setting) or `animate={false}`
 * the pose is drawn once, still.
 */
export interface MascotProps {
  pose: PoseName;
  /** Width in dp; height follows the pose's aspect ratio. */
  size: number;
  animate?: boolean;
  /** Spoken description. Omit for purely decorative use (hidden from screen readers). */
  label?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

interface Motion {
  tx?: number;
  ty?: number;
  sx?: number;
  sy?: number;
  r?: number;
  o?: number;
}

type Animator = (t: number) => Motion;

const TAU = Math.PI * 2;

function clamp01(v: number) {
  'worklet';
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth(v: number) {
  'worklet';
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
}

/** Breath curve: 0 → 1 → 0 once per cycle. */
function breath(t: number) {
  'worklet';
  return (1 - Math.cos(TAU * t)) / 2;
}

/** One dumbbell rep: quick press, short hold, slower lowering, rest. */
function rep(t: number) {
  'worklet';
  if (t < 0.22) return smooth(t / 0.22);
  if (t < 0.38) return 1;
  if (t < 0.74) return 1 - smooth((t - 0.38) / 0.36);
  return 0;
}

function hop(t: number) {
  'worklet';
  const s = Math.sin(Math.PI * t);
  return s * s;
}

function twinkle(t: number, phase: number): Motion {
  'worklet';
  const s = (Math.sin(TAU * (t + phase)) + 1) / 2;
  return { sx: 0.55 + 0.6 * s, sy: 0.55 + 0.6 * s, o: 0.35 + 0.65 * s, r: 25 * s };
}

/** Per pose: loop length and how each layer moves. Layers not listed stay still. */
const MOTION: Record<PoseName, { duration: number; layers: Record<string, Animator> }> = {
  rest: {
    duration: 4200,
    layers: {
      body: (t) => {
        'worklet';
        const b = breath(t);
        return { sy: 1 + 0.035 * b, sx: 1 + 0.008 * b };
      },
      head: (t) => {
        'worklet';
        return { ty: -1.1 * breath(t) };
      },
      ear: (t) => {
        'worklet';
        // A quick double twitch early in the loop.
        const q = clamp01((t - 0.18) / 0.12);
        return { ty: -1.1 * breath(t), r: -6 * Math.sin(TAU * q) * (1 - q) };
      },
      puff: (t) => {
        'worklet';
        const q = clamp01((t - 0.52) / 0.42);
        return { o: Math.sin(Math.PI * q), tx: -9 * q, ty: -2 * q, sx: 0.55 + 0.55 * q, sy: 0.55 + 0.55 * q };
      },
      bubble: (t) => {
        'worklet';
        return { ty: -2.2 * Math.sin(TAU * t) };
      },
      dumbbell: (t) => {
        'worklet';
        return { ty: -2.2 * Math.sin(TAU * t), r: 6 * Math.sin(TAU * 2 * t) };
      },
    },
  },
  lift: {
    duration: 2400,
    layers: {
      shadow: (t) => {
        'worklet';
        return { sx: 1 + 0.04 * rep(t) };
      },
      body: (t) => {
        'worklet';
        const r = rep(t);
        return { sy: 1 - 0.035 * r, sx: 1 + 0.02 * r };
      },
      head: (t) => {
        'worklet';
        return { ty: 2.2 * rep(t) };
      },
      eyesOpen: (t) => {
        'worklet';
        const r = rep(t);
        return { ty: 2.2 * r, o: 1 - smooth((r - 0.45) / 0.2) };
      },
      eyesSquint: (t) => {
        'worklet';
        const r = rep(t);
        return { ty: 2.2 * r, o: smooth((r - 0.45) / 0.2) };
      },
      sweat: (t) => {
        'worklet';
        const q = clamp01((t - 0.2) / 0.6);
        return { o: 0.95 * Math.sin(Math.PI * q), ty: 7 * q };
      },
      weight: (t) => {
        'worklet';
        return { ty: -24 * rep(t) };
      },
    },
  },
  cheer: {
    duration: 1500,
    layers: {
      shadow: (t) => {
        'worklet';
        const h = hop(t);
        return { sx: 1 - 0.16 * h, o: 1 - 0.35 * h };
      },
      sparkA: (t) => {
        'worklet';
        return twinkle(t, 0);
      },
      sparkB: (t) => {
        'worklet';
        return twinkle(t, 0.35);
      },
      sparkC: (t) => {
        'worklet';
        return twinkle(t, 0.6);
      },
      sparkD: (t) => {
        'worklet';
        return twinkle(t, 0.15);
      },
      body: (t) => {
        'worklet';
        return { ty: -7 * hop(t) };
      },
      ears: (t) => {
        'worklet';
        return { ty: -7 * hop(t), r: 0 };
      },
      armL: (t) => {
        'worklet';
        return { ty: -7 * hop(t), r: 9 * Math.sin(TAU * t) };
      },
      armR: (t) => {
        'worklet';
        return { ty: -7 * hop(t), r: -9 * Math.sin(TAU * t) };
      },
      head: (t) => {
        'worklet';
        return { ty: -7 * hop(t) };
      },
      scarf: (t) => {
        'worklet';
        return { ty: -7 * hop(t) };
      },
    },
  },
  head: { duration: 1000, layers: {} },
};

type Rim = { color: string; width: number } | null;

function renderNode(n: ArtNode, rim: Rim, key: string | number): ReactNode {
  if (n.t === 'g') {
    const parts = [n.translate ? `translate(${n.translate.join(' ')})` : '', n.rotate ? `rotate(${n.rotate.join(' ')})` : ''].filter(Boolean).join(' ');
    return (
      <G key={key} transform={parts || undefined}>
        {n.children.map((c, i) => renderNode(c, rim, i))}
      </G>
    );
  }
  const a = paintAttrs(n, rim);
  const common = {
    fill: a.fill,
    stroke: a.stroke,
    strokeWidth: a.strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    opacity: a.opacity,
  };
  if (n.t === 'path') return <Path key={key} d={n.d} {...common} />;
  if (n.t === 'ellipse') return <Ellipse key={key} cx={n.cx} cy={n.cy} rx={n.rx} ry={n.ry} {...common} />;
  return <Rect key={key} x={n.x} y={n.y} width={n.w} height={n.h} rx={n.r ?? 0} {...common} />;
}

function layerArt(layers: Layer[], rim: Rim) {
  return layers.flatMap((l) => l.nodes.map((n, i) => renderNode(n, rim, `${l.id}-${i}`)));
}

function hasRim(pose: Pose, l: Layer) {
  return l.id !== 'shadow' && !l.hidden && !(pose.noRim ?? []).includes(l.id);
}

function MascotImpl({ pose: name, size, animate = true, label, style, testID }: MascotProps) {
  const { palette, reduceMotion } = useTheme();
  const pose = poses[name];
  const motion = MOTION[name];
  const height = Math.round((size * pose.height) / pose.width);
  const rim: Rim = { color: palette.sticker, width: RIM };
  const still = reduceMotion || !animate || Object.keys(motion.layers).length === 0;
  const a11y = label
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label }
    : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
  const viewBox = `0 0 ${pose.width} ${pose.height}`;

  if (still) {
    return (
      <View testID={testID} style={[{ width: size, height }, style]} {...a11y}>
        <Svg width={size} height={height} viewBox={viewBox}>
          {layerArt(pose.layers.filter((l) => hasRim(pose, l)), rim)}
          {layerArt(pose.layers.filter((l) => !l.hidden), null)}
        </Svg>
      </View>
    );
  }

  const animated = (l: Layer) => !!motion.layers[l.id];
  const staticRims = pose.layers.filter((l) => hasRim(pose, l) && !animated(l));
  const movingRims = pose.layers.filter((l) => hasRim(pose, l) && animated(l));
  const k = size / pose.width;
  return (
    <View testID={testID} style={[{ width: size, height }, style]} {...a11y}>
      <Clock duration={motion.duration}>
        {(clock) => (
          <>
            {staticRims.length ? (
              <Svg style={StyleSheet.absoluteFill} width={size} height={height} viewBox={viewBox}>
                {layerArt(staticRims, rim)}
              </Svg>
            ) : null}
            {movingRims.map((l) => (
              <AnimatedLayer key={`rim-${l.id}`} clock={clock} animator={motion.layers[l.id]} layer={l} rim={rim} k={k} width={size} height={height} viewBox={viewBox} />
            ))}
            {pose.layers.map((l) =>
              animated(l) ? (
                <AnimatedLayer key={l.id} clock={clock} animator={motion.layers[l.id]} layer={l} rim={null} k={k} width={size} height={height} viewBox={viewBox} />
              ) : l.hidden ? null : (
                <Svg key={l.id} style={StyleSheet.absoluteFill} width={size} height={height} viewBox={viewBox}>
                  {layerArt([l], null)}
                </Svg>
              ),
            )}
          </>
        )}
      </Clock>
    </View>
  );
}

/** Drives a 0→1 loop for every layer of one mascot. */
function Clock({ duration, children }: { duration: number; children: (clock: SharedValue<number>) => ReactNode }) {
  const clock = useSharedValue(0);
  useEffect(() => {
    clock.value = 0;
    clock.value = withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(clock);
  }, [clock, duration]);
  return <>{children(clock)}</>;
}

function AnimatedLayer({
  clock,
  animator,
  layer,
  rim,
  k,
  width,
  height,
  viewBox,
}: {
  clock: SharedValue<number>;
  animator: Animator;
  layer: Layer;
  rim: Rim;
  k: number;
  width: number;
  height: number;
  viewBox: string;
}) {
  // Pivot relative to the view centre (RN transforms rotate/scale about it).
  const [ox, oy] = layer.origin ?? [width / k / 2, height / k / 2];
  const dx = ox * k - width / 2;
  const dy = oy * k - height / 2;
  const style = useAnimatedStyle(() => {
    const m = animator(clock.value);
    return {
      opacity: m.o ?? 1,
      transform: [
        { translateX: dx + (m.tx ?? 0) * k },
        { translateY: dy + (m.ty ?? 0) * k },
        { rotate: `${m.r ?? 0}deg` },
        { scaleX: m.sx ?? 1 },
        { scaleY: m.sy ?? 1 },
        { translateX: -dx },
        { translateY: -dy },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, COMPOSITED, style]}>
      <Svg width={width} height={height} viewBox={viewBox}>
        {layerArt([layer], rim)}
      </Svg>
    </Animated.View>
  );
}

/**
 * On web every moving layer is its own element; without a compositor layer the
 * browser snaps each one to whole pixels independently, so outline, body and
 * head drift a pixel apart every frame and the dog seems to vibrate. Promoting
 * them keeps sub-pixel motion smooth and in step.
 */
const COMPOSITED = Platform.OS === 'web' ? ({ willChange: 'transform', backfaceVisibility: 'hidden' } as object) : null;

export const Mascot = memo(MascotImpl);
