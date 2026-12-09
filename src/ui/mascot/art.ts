/**
 * Mascot artwork as plain data.
 *
 * Original vector redrawing of the INCREP puppy, a character designed and
 * owned by the app's author (see THIRD_PARTY_LICENSES.md, "Own artwork").
 * Shapes are described once here and rendered two ways: animated layers in
 * the app (`Mascot.tsx`) and static SVG strings for previews and icons
 * (`toSvg`). No React Native imports, so scripts and tests can use it.
 */

export const INK = '#3A2A22';

export const C = {
  ink: INK,
  fur: '#40352F',
  tan: '#E9A35F',
  white: '#FFFBF4',
  band: '#D6E34E',
  towelFold: '#C9C0B6',
  blush: '#FF9AA2',
  mouth: '#7A3428',
  tongue: '#F08A8A',
  sweat: '#9ED3F2',
  plate: '#E0703F',
  bar: '#D2C9BF',
  gold: '#F2B84B',
  spark: '#F08F5A',
  shadow: INK,
} as const;

export interface Paint {
  fill?: string;
  /** Outline colour; defaults to ink. Use 'none' for no outline. */
  stroke?: string;
  /** Outline width in viewBox units; defaults to `SW`. */
  sw?: number;
  opacity?: number;
}

export type ArtNode =
  | ({ t: 'path'; d: string } & Paint)
  | ({ t: 'ellipse'; cx: number; cy: number; rx: number; ry: number } & Paint)
  | ({ t: 'rect'; x: number; y: number; w: number; h: number; r?: number } & Paint)
  | { t: 'g'; rotate?: [number, number, number]; translate?: [number, number]; children: ArtNode[] };

/** Default outline width (viewBox units). */
export const SW = 3;

const path = (d: string, fill = 'none', p: Paint = {}): ArtNode => ({ t: 'path', d, fill, ...p });
const line = (d: string, sw = SW, stroke: string = C.ink): ArtNode => ({ t: 'path', d, fill: 'none', stroke, sw });
const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, p: Paint = {}): ArtNode => ({ t: 'ellipse', cx, cy, rx, ry, fill, ...p });
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, p: Paint = {}): ArtNode => ({ t: 'rect', x, y, w, h, r, fill, ...p });
const group = (children: ArtNode[], rotate?: [number, number, number], translate?: [number, number]): ArtNode => ({ t: 'g', rotate, translate, children });

export interface Layer {
  id: string;
  nodes: ArtNode[];
  /** Pivot for rotation/scale animations, in viewBox units. */
  origin?: [number, number];
  /** Starts invisible (shown only by an animation). */
  hidden?: boolean;
}

export interface Pose {
  width: number;
  height: number;
  /** Bottom to top. */
  layers: Layer[];
  /** Layers excluded from the shared, static sticker edge. */
  noRim?: string[];
}

// ---------------------------------------------------------------------------
// Shared parts
// ---------------------------------------------------------------------------

/**
 * Dumbbell centred on (cx, cy); `s` scales it. Solid ink by default (icon
 * style); with `colors` it gets outlined plates so it reads over dark fur.
 */
function dumbbell(cx: number, cy: number, s = 1, colors?: { bar: string; plate: string }): ArtNode[] {
  const k = (v: number) => v * s;
  const bar = colors?.bar ?? C.ink;
  const plate = colors?.plate ?? C.ink;
  const p: Paint = colors ? { sw: 2.4 } : { stroke: 'none' };
  return [
    rect(cx - k(18), cy - k(3), k(36), k(6), k(3), bar, p),
    rect(cx - k(26), cy - k(15), k(9), k(30), k(4.5), plate, p),
    rect(cx + k(17), cy - k(15), k(9), k(30), k(4.5), plate, p),
    rect(cx - k(34), cy - k(10), k(7), k(20), k(3.5), plate, p),
    rect(cx + k(27), cy - k(10), k(7), k(20), k(3.5), plate, p),
  ];
}

/** Four-point sparkle centred on (cx, cy) with radius r. */
function sparkle(cx: number, cy: number, r: number, fill: string): ArtNode {
  const q = r * 0.28;
  return path(
    `M${cx} ${cy - r} C${cx + q * 0.4} ${cy - q}, ${cx + q} ${cy - q * 0.4}, ${cx + r} ${cy} C${cx + q} ${cy + q * 0.4}, ${cx + q * 0.4} ${cy + q}, ${cx} ${cy + r} C${cx - q * 0.4} ${cy + q}, ${cx - q} ${cy + q * 0.4}, ${cx - r} ${cy} C${cx - q} ${cy - q * 0.4}, ${cx - q * 0.4} ${cy - q}, ${cx} ${cy - r} Z`,
    fill,
    { sw: 2.2 },
  );
}

/** Floppy ears of the front-facing head (drawn behind it). */
const frontEars: ArtNode[] = [
  path('M62 50 C42 48 28 70 30 98 C31 112 44 116 52 104 C57 95 58 76 68 60 Z', C.fur),
  path('M138 50 C158 48 172 70 170 98 C169 112 156 116 148 104 C143 95 142 76 132 60 Z', C.fur),
];

/** Front-facing head used by the sitting poses (centre x = 100), no ears. */
function frontHead(face: ArtNode[]): ArtNode[] {
  return [
    path('M48 88 C48 56 72 38 100 38 C128 38 152 56 152 88 C152 113 132 129 100 129 C68 129 48 113 48 88 Z', C.fur),
    // Headband with a knot on the right.
    path('M50 74 C74 60 126 60 150 74 L151 86 C126 74 74 74 49 86 Z', C.band),
    path('M148 72 C156 64 166 62 172 56 C172 66 166 74 152 80 Z', C.band, { sw: 2.4 }),
    path('M150 78 C160 78 168 82 174 80 C170 88 160 90 150 86 Z', C.band, { sw: 2.4 }),
    // Tan eyebrows.
    ellipse(81, 86, 6.5, 4.2, C.tan, { stroke: 'none' }),
    ellipse(119, 86, 6.5, 4.2, C.tan, { stroke: 'none' }),
    // White chin.
    path('M85 126 C89 117 111 117 115 126 C109 130 91 130 85 126 Z', C.white, { sw: 2.4 }),
    ...face,
  ];
}

const frontNose = path('M94 102.5 C94 99 106 99 106 102.5 C106 106 102 109 100 109 C98 109 94 106 94 102.5 Z', C.ink, { stroke: 'none' });
const smallSmile = line('M92 112.5 C95 116.5 99 115.5 100 112 C101 115.5 105 116.5 108 112.5', 2.4);
const blush = [ellipse(68, 107, 6.5, 3.6, C.blush, { stroke: 'none', opacity: 0.75 }), ellipse(132, 107, 6.5, 3.6, C.blush, { stroke: 'none', opacity: 0.75 })];

const openEyes = [
  ellipse(82, 97, 4.3, 5.4, C.ink, { stroke: 'none' }),
  ellipse(118, 97, 4.3, 5.4, C.ink, { stroke: 'none' }),
  ellipse(83.6, 95, 1.5, 1.7, C.white, { stroke: 'none' }),
  ellipse(119.6, 95, 1.5, 1.7, C.white, { stroke: 'none' }),
];
const squintEyes = [line('M76 92 L87 97 L76 102', 3.2), line('M124 92 L113 97 L124 102', 3.2)];
const happyEyes = [line('M75 99 C78 91.5 86 91.5 89 99', 3.2), line('M111 99 C114 91.5 122 91.5 125 99', 3.2)];

const sittingBody = [
  path('M60 188 C53 160 66 127 100 125 C134 127 147 160 140 188 Z', C.fur),
  ellipse(74, 187, 13, 6.5, C.tan),
  ellipse(126, 187, 13, 6.5, C.tan),
  line('M70 184 L70 189', 2), line('M78 184 L78 189', 2), line('M122 184 L122 189', 2), line('M130 184 L130 189', 2),
];

function shaker(x: number, y: number): ArtNode[] {
  // Cup 36 wide, 52 tall; (x, y) is the top-left of the lid.
  return [
    path(`M${x + 2} ${y + 12} L${x + 38} ${y + 12} L${x + 34} ${y + 62} C${x + 34} ${y + 64} ${x + 32} ${y + 65} ${x + 30} ${y + 65} L${x + 10} ${y + 65} C${x + 8} ${y + 65} ${x + 6} ${y + 64} ${x + 6} ${y + 62} Z`, C.band),
    line(`M${x + 8} ${y + 26} L${x + 8} ${y + 44}`, 2.4, C.white),
    rect(x, y, 40, 14, 4, C.band),
    rect(x + 6, y - 7, 14, 8, 3, C.band, { sw: 2.6 }),
  ];
}

// ---------------------------------------------------------------------------
// Poses
// ---------------------------------------------------------------------------

/** Lying down after a set, dreaming of the next one (the reference drawing). */
export const restPose: Pose = {
  width: 340,
  height: 190,
  noRim: ['puff', 'bubble', 'dumbbell'],
  layers: [
    { id: 'shadow', nodes: [ellipse(186, 181, 128, 5, C.shadow, { stroke: 'none', opacity: 0.08 })] },
    {
      id: 'body',
      origin: [230, 180],
      nodes: [
        path('M150 102 C192 90 252 92 282 112 C304 126 308 166 292 176 C282 181 184 181 150 178 Z', C.fur),
        path('M213 179 C210 165 218 158 229 159 C238 160 241 168 239 179 Z', C.tan),
        line('M221 172 L221 178', 2), line('M230 171 L230 178', 2),
        // Towel over the back.
        path('M194 104 C206 92 228 90 242 98 C247 116 247 138 242 155 C233 158 219 156 208 151 C204 134 200 118 194 104 Z', C.white),
        line('M228 120 L228 136', 2.8, C.towelFold),
      ],
    },
    { id: 'shaker', nodes: shaker(268, 112) },
    {
      id: 'head',
      origin: [126, 178],
      nodes: [
        path('M80 142 C77 108 99 88 128 88 C157 88 176 106 174 138 C173 162 158 178 127 178 C96 178 81 163 80 142 Z', C.fur),
        // Left ear hanging down the side of the head.
        path('M98 95 C82 95 66 114 65 133 C64 146 73 151 81 146 C88 141 89 126 98 112 Z', C.fur),
        path('M80 124 C100 109 140 101 171 102 L173 115 C143 113 104 121 82 136 Z', C.band),
        ellipse(101, 134, 6.5, 4.2, C.tan, { stroke: 'none' }),
        ellipse(141, 133, 6.5, 4.2, C.tan, { stroke: 'none' }),
        line('M94 146 L111 147', 3.4),
        line('M131 147 L148 146', 3.4),
        path('M115 155 C115 152 127 152 127 155 C127 159 123 162 121 162 C119 162 115 159 115 155 Z', C.ink, { stroke: 'none' }),
        line('M114 166 C117 169 121 168 121 165 C121 168 125 169 128 166', 2.2),
        path('M107 178 C110 171 132 171 136 178 Z', C.white, { sw: 2.4 }),
      ],
    },
    {
      id: 'ear',
      origin: [112, 92],
      nodes: [path('M104 92 C122 74 172 76 192 100 C202 112 201 129 191 133 C181 137 172 126 164 116 C151 101 131 97 111 105 Z', C.fur)],
    },
    {
      id: 'paws',
      nodes: [
        path('M69 180 C67 169 75 164 85 164 C95 164 100 170 99 180 Z', C.tan),
        line('M79 173 L79 179', 2), line('M88 172 L88 179', 2),
        path('M150 180 C150 170 158 166 166 166 C176 166 181 172 180 180 Z', C.tan),
        line('M160 174 L160 179', 2), line('M169 173 L169 179', 2),
      ],
    },
    {
      id: 'puff',
      origin: [62, 158],
      nodes: [path('M47 164 C38 165 36 154 44 152 C43 144 54 142 57 148 C63 145 69 152 64 157 C67 163 58 167 54 163 C52 166 49 166 47 164 Z', C.white, { sw: 2.4 })],
    },
    {
      id: 'bubble',
      origin: [112, 84],
      nodes: [path('M124 71 A48 33 0 1 0 107 67 C107 74 105 80 101 85 C110 83 118 78 124 71 Z', C.white, { sw: 2.8 })],
    },
    { id: 'dumbbell', origin: [129, 38], nodes: [group(dumbbell(129, 38, 0.95), [-8, 129, 38])] },
  ],
};

/** Sitting up, pressing a dumbbell (training / "today"). */
export const liftPose: Pose = {
  width: 200,
  height: 200,
  noRim: ['sweat', 'eyesSquint', 'eyesOpen'],
  layers: [
    { id: 'shadow', origin: [100, 192], nodes: [ellipse(100, 192, 62, 5, C.shadow, { stroke: 'none', opacity: 0.08 })] },
    { id: 'body', origin: [100, 192], nodes: sittingBody },
    { id: 'head', origin: [100, 129], nodes: [...frontEars, ...frontHead([frontNose, smallSmile, ...blush])] },
    { id: 'eyesOpen', origin: [100, 129], nodes: openEyes },
    { id: 'eyesSquint', origin: [100, 129], nodes: squintEyes, hidden: true },
    { id: 'sweat', origin: [163, 50], nodes: [path('M163 40 C163 40 169 48 169 53 C169 57 166 59 163 59 C160 59 157 57 157 53 C157 48 163 40 163 40 Z', C.sweat, { sw: 2.2 })] },
    {
      id: 'weight',
      origin: [100, 160],
      nodes: [
        ...dumbbell(100, 160, 1.45, { bar: C.bar, plate: C.plate }),
        ellipse(80, 160, 9, 8.5, C.tan),
        line('M76 156 L76 163', 1.8), line('M82 155 L82 163', 1.8),
        ellipse(120, 160, 9, 8.5, C.tan),
        line('M118 155 L118 163', 1.8), line('M124 156 L124 163', 1.8),
      ],
    },
  ],
};

/** Arms up after a finished session or a new record (banzai!). */
export const cheerPose: Pose = {
  width: 200,
  height: 200,
  noRim: ['sparkA', 'sparkB', 'sparkC', 'sparkD'],
  layers: [
    { id: 'shadow', origin: [100, 192], nodes: [ellipse(100, 192, 62, 5, C.shadow, { stroke: 'none', opacity: 0.08 })] },
    { id: 'sparkA', origin: [28, 52], nodes: [sparkle(28, 52, 11, C.gold)] },
    { id: 'sparkB', origin: [176, 38], nodes: [sparkle(176, 38, 8, C.spark)] },
    { id: 'sparkC', origin: [178, 138], nodes: [sparkle(178, 138, 7, C.gold)] },
    { id: 'sparkD', origin: [20, 140], nodes: [sparkle(20, 140, 6, C.spark)] },
    { id: 'body', origin: [100, 192], nodes: sittingBody },
    { id: 'ears', origin: [100, 129], nodes: frontEars },
    {
      id: 'armL',
      origin: [70, 142],
      nodes: [
        path('M77.1 135.7 L29.1 81.7 A9.5 9.5 0 0 0 14.9 94.3 L62.9 148.3 A9.5 9.5 0 0 0 77.1 135.7 Z', C.fur),
        ellipse(22, 88, 11, 10, C.tan),
        line('M18 82 L17.5 88', 1.8), line('M25 81 L25 87', 1.8),
      ],
    },
    {
      id: 'armR',
      origin: [130, 142],
      nodes: [
        path('M122.9 135.7 L170.9 81.7 A9.5 9.5 0 0 1 185.1 94.3 L137.1 148.3 A9.5 9.5 0 0 1 122.9 135.7 Z', C.fur),
        ellipse(178, 88, 11, 10, C.tan),
        line('M182 82 L182.5 88', 1.8), line('M175 81 L175 87', 1.8),
      ],
    },
    {
      id: 'head',
      origin: [100, 129],
      nodes: frontHead([
        ...happyEyes,
        frontNose,
        path('M91 111 C91 124 109 124 109 111 C104 114 96 114 91 111 Z', C.mouth, { sw: 2.4 }),
        path('M95 118.5 C97 122.5 103 122.5 105 118.5 C102 116.5 98 116.5 95 118.5 Z', C.tongue, { stroke: 'none' }),
        ...blush,
      ]),
    },
    {
      id: 'scarf',
      origin: [100, 192],
      nodes: [
        // Towel worn as a scarf; it also hides where the arms meet the body.
        path('M60 131 C78 142 122 142 140 131 L142 142 C122 154 78 154 58 142 Z', C.white, { sw: 2.6 }),
        path('M112 146 L118 170 C118 173 128 172 128 169 L122 144 Z', C.white, { sw: 2.6 }),
        line('M118 152 L121 164', 2.2, C.towelFold),
      ],
    },
  ],
};

/** Head only, for small spots and icons (static). */
export const headPose: Pose = {
  width: 160,
  height: 120,
  layers: [
    {
      id: 'head',
      nodes: [group([...frontEars, ...frontHead([...happyEyes, frontNose, smallSmile, ...blush])], undefined, [-20, -24])],
    },
  ],
};

export const poses = { rest: restPose, lift: liftPose, cheer: cheerPose, head: headPose } as const;
export type PoseName = keyof typeof poses;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const num = (v: number) => (Math.round(v * 100) / 100).toString();

/** Attributes shared by every shape. */
export function paintAttrs(n: Paint, rim: { color: string; width: number } | null) {
  if (rim) {
    return { fill: rim.color, stroke: rim.color, strokeWidth: rim.width, opacity: 1 };
  }
  const stroke = n.stroke ?? C.ink;
  return {
    fill: n.fill ?? 'none',
    stroke: stroke === 'none' ? undefined : stroke,
    strokeWidth: stroke === 'none' ? undefined : (n.sw ?? SW),
    opacity: n.opacity ?? 1,
  };
}

function nodeToSvg(n: ArtNode, rim: { color: string; width: number } | null): string {
  if (n.t === 'g') {
    const parts = [n.translate ? `translate(${n.translate.join(' ')})` : '', n.rotate ? `rotate(${n.rotate.join(' ')})` : ''].filter(Boolean).join(' ');
    return `<g${parts ? ` transform="${parts}"` : ''}>${n.children.map((c) => nodeToSvg(c, rim)).join('')}</g>`;
  }
  const a = paintAttrs(n, rim);
  const common = `fill="${a.fill}"${a.stroke ? ` stroke="${a.stroke}" stroke-width="${a.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"` : ''}${a.opacity !== 1 ? ` opacity="${a.opacity}"` : ''}`;
  if (n.t === 'path') return `<path d="${n.d}" ${common}/>`;
  if (n.t === 'ellipse') return `<ellipse cx="${num(n.cx)}" cy="${num(n.cy)}" rx="${num(n.rx)}" ry="${num(n.ry)}" ${common}/>`;
  return `<rect x="${num(n.x)}" y="${num(n.y)}" width="${num(n.w)}" height="${num(n.h)}" rx="${num(n.r ?? 0)}" ${common}/>`;
}

/** Rim width (viewBox units) of the sticker edge. */
export const RIM = 9;

/** Static SVG of a pose, with an optional sticker edge colour. */
export function toSvg(pose: Pose, opts: { rim?: string | null; background?: string; width?: number } = {}): string {
  const rim = opts.rim ? { color: opts.rim, width: RIM } : null;
  const skip = new Set(pose.noRim ?? []);
  const rimLayer = rim
    ? pose.layers
        .filter((l) => !skip.has(l.id) && !l.hidden && l.id !== 'shadow')
        .map((l) => l.nodes.map((n) => nodeToSvg(n, rim)).join(''))
        .join('')
    : '';
  const body = pose.layers
    .filter((l) => !l.hidden)
    .map((l) => l.nodes.map((n) => nodeToSvg(n, null)).join(''))
    .join('');
  const bg = opts.background ? `<rect width="${pose.width}" height="${pose.height}" fill="${opts.background}"/>` : '';
  const w = opts.width ?? pose.width;
  const h = Math.round((w * pose.height) / pose.width);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${pose.width} ${pose.height}">${bg}${rimLayer}${body}</svg>`;
}
