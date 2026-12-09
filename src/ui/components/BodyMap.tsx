/**
 * Interactive muscle map (original geometric artwork). Regions are defined
 * for the left half of each view and mirrored. Deep muscles are shown
 * through the region that covers them. Values (0–1) colour the heat scale.
 */
import { memo, useMemo } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

type Pt = [number, number];
interface Region {
  key: string;
  /** Muscles represented by this region (first one is selected on tap). */
  muscles: string[];
  pts: Pt[];
}

const FRONT: Region[] = [
  { key: 'f-traps', muscles: ['trapezius'], pts: [[90, 54], [74, 63], [64, 70], [82, 70], [92, 62]] },
  { key: 'f-adelt', muscles: ['anterior_deltoid'], pts: [[64, 70], [52, 76], [46, 90], [54, 100], [62, 88], [72, 78]] },
  { key: 'f-ldelt', muscles: ['lateral_deltoid', 'supraspinatus'], pts: [[52, 76], [42, 84], [39, 104], [45, 108], [46, 90]] },
  { key: 'f-pec', muscles: ['pectoralis_major'], pts: [[72, 78], [62, 88], [60, 104], [67, 116], [84, 120], [97, 114], [97, 80], [84, 74]] },
  { key: 'f-serratus', muscles: ['serratus_anterior'], pts: [[60, 118], [63, 138], [70, 136], [68, 121]] },
  { key: 'f-biceps', muscles: ['biceps_brachii'], pts: [[45, 110], [40, 114], [38, 134], [42, 147], [49, 145], [53, 128], [54, 106]] },
  { key: 'f-brachialis', muscles: ['brachialis'], pts: [[53, 128], [49, 145], [53, 150], [57, 134]] },
  { key: 'f-brachiorad', muscles: ['brachioradialis', 'forearms'], pts: [[38, 152], [32, 170], [31, 188], [37, 186], [43, 162], [46, 151]] },
  { key: 'f-flexors', muscles: ['forearm_flexors', 'forearms'], pts: [[46, 151], [43, 162], [37, 186], [35, 208], [42, 210], [48, 182], [52, 156]] },
  { key: 'f-abs', muscles: ['rectus_abdominis', 'transverse_abdominis'], pts: [[87, 124], [87, 190], [98, 198], [98, 122]] },
  { key: 'f-obliques', muscles: ['obliques', 'transverse_abdominis'], pts: [[70, 124], [67, 150], [71, 182], [85, 196], [85, 126]] },
  { key: 'f-hipflex', muscles: ['hip_flexors'], pts: [[73, 196], [85, 205], [91, 223], [80, 220]] },
  { key: 'f-abductors', muscles: ['abductors'], pts: [[64, 198], [58, 214], [59, 238], [66, 208]] },
  { key: 'f-quads', muscles: ['quadriceps'], pts: [[66, 208], [59, 240], [63, 290], [72, 306], [86, 302], [84, 278], [80, 232], [73, 214]] },
  { key: 'f-adductors', muscles: ['adductors'], pts: [[91, 226], [81, 232], [85, 278], [94, 286], [98, 240]] },
  { key: 'f-tibialis', muscles: ['tibialis_anterior'], pts: [[70, 326], [66, 360], [70, 398], [77, 396], [77, 352], [79, 326]] },
  { key: 'f-calf', muscles: ['gastrocnemius', 'soleus'], pts: [[80, 326], [78, 352], [78, 394], [86, 378], [89, 340]] },
];

const BACK: Region[] = [
  { key: 'b-traps', muscles: ['trapezius'], pts: [[98, 54], [87, 58], [66, 70], [80, 75], [90, 92], [98, 114]] },
  { key: 'b-pdelt', muscles: ['posterior_deltoid'], pts: [[66, 70], [52, 76], [46, 90], [54, 98], [66, 82]] },
  { key: 'b-ldelt', muscles: ['lateral_deltoid'], pts: [[52, 76], [42, 84], [39, 104], [45, 108], [46, 90]] },
  { key: 'b-infra', muscles: ['infraspinatus_teres_minor', 'supraspinatus'], pts: [[66, 82], [56, 96], [64, 110], [80, 104], [82, 86], [80, 75]] },
  { key: 'b-rhomboids', muscles: ['rhomboids'], pts: [[90, 92], [80, 104], [84, 120], [98, 124], [98, 114]] },
  { key: 'b-lats', muscles: ['latissimus_dorsi'], pts: [[64, 110], [61, 130], [67, 158], [80, 176], [87, 160], [84, 120], [80, 104]] },
  { key: 'b-erectors', muscles: ['erector_spinae', 'quadratus_lumborum'], pts: [[88, 128], [87, 196], [98, 200], [98, 126]] },
  { key: 'b-triceps', muscles: ['triceps_brachii'], pts: [[45, 110], [40, 114], [36, 136], [41, 150], [50, 146], [55, 124], [54, 104]] },
  { key: 'b-extensors', muscles: ['forearm_extensors', 'forearms'], pts: [[36, 153], [30, 176], [33, 208], [41, 210], [47, 180], [52, 153]] },
  { key: 'b-gmed', muscles: ['gluteus_medius'], pts: [[67, 194], [62, 210], [72, 215], [88, 206], [85, 196]] },
  { key: 'b-gmax', muscles: ['gluteus_maximus'], pts: [[62, 212], [62, 236], [72, 252], [98, 250], [98, 214], [88, 207], [72, 216]] },
  { key: 'b-abductors', muscles: ['abductors'], pts: [[62, 198], [57, 214], [61, 236], [62, 212]] },
  { key: 'b-hams', muscles: ['hamstrings'], pts: [[62, 250], [62, 290], [70, 312], [86, 306], [91, 256], [72, 256]] },
  { key: 'b-adductors', muscles: ['adductors'], pts: [[92, 256], [87, 300], [96, 298], [98, 256]] },
  { key: 'b-gastroc', muscles: ['gastrocnemius'], pts: [[66, 326], [64, 356], [72, 372], [86, 370], [90, 340], [84, 322]] },
  { key: 'b-soleus', muscles: ['soleus'], pts: [[68, 372], [70, 398], [80, 400], [86, 372], [72, 375]] },
];

const SILHOUETTE: Pt[] = [
  [91, 50], [89, 60], [66, 66], [46, 74], [38, 86], [34, 110], [31, 150], [25, 180], [23, 212], [27, 240], [35, 242],
  [41, 214], [47, 184], [55, 152], [59, 128], [62, 120], [64, 160], [62, 196], [56, 216], [58, 250], [62, 300], [64, 330],
  [63, 370], [67, 404], [63, 422], [89, 422], [85, 404], [88, 370], [92, 330], [94, 300], [97, 236], [100, 230],
];

/**
 * react-native-svg on web turns `onPress` into responder props that React
 * DOM rejects (console noise); a plain click handler does the same job there.
 */
const pressProps = (fn: (() => void) | undefined) =>
  !fn ? {} : Platform.OS === 'web' ? ({ onClick: fn } as unknown as { onPress: () => void }) : { onPress: fn };

const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [200 - x, y] as Pt);
const toPath = (pts: Pt[]) => `M${pts.map(([x, y]) => `${x} ${y}`).join('L')}Z`;
const silhouettePath = (() => {
  const right = mirror(SILHOUETTE).reverse();
  return toPath([...SILHOUETTE, ...right]);
})();

export interface BodyMapProps {
  /** Intensity 0–1 per muscle id. */
  values?: Record<string, number>;
  selected?: string | null;
  onSelect?: (muscleId: string) => void;
  width?: number;
  showLabels?: boolean;
}

export const BodyMap = memo(function BodyMap({ values = {}, selected, onSelect, width = 320, showLabels = true }: BodyMapProps) {
  const { palette } = useTheme();
  const { t } = useTranslation();
  const height = (width / 420) * 456;
  const color = (v: number) => {
    if (v <= 0) return palette.surfacePressed;
    const idx = Math.min(4, Math.max(1, Math.ceil(v * 4)));
    return palette.heat[idx];
  };
  const regionValue = (r: Region) => Math.max(0, ...r.muscles.map((m) => values[m] ?? 0));
  const views = useMemo(
    () => [
      { key: 'front', dx: 0, regions: FRONT, label: t('library.front') },
      { key: 'back', dx: 220, regions: BACK, label: t('library.back') },
    ],
    [t],
  );
  return (
    <View accessible={!onSelect} accessibilityLabel={t('library.bodyMap')}>
      <Svg width={width} height={height} viewBox="0 0 420 456">
        {views.map((v) => (
          <G key={v.key} x={v.dx}>
            <Path d={silhouettePath} fill={palette.surfaceAlt} stroke={palette.lineStrong} strokeWidth={1} />
            <Circle cx={100} cy={31} r={18} fill={palette.surfaceAlt} stroke={palette.lineStrong} strokeWidth={1} />
            {v.regions.flatMap((r) => {
              const isSel = !!selected && r.muscles.includes(selected);
              const fill = color(regionValue(r));
              return [r.pts, mirror(r.pts)].map((pts, side) => (
                <Path
                  key={`${r.key}-${side}`}
                  d={toPath(pts)}
                  fill={fill}
                  stroke={isSel ? palette.text : palette.bg}
                  strokeWidth={isSel ? 2 : 1}
                  strokeLinejoin="round"
                  {...pressProps(onSelect ? () => onSelect(r.muscles[0]) : undefined)}
                />
              ));
            })}
            {showLabels ? (
              <SvgText x={100} y={448} fill={palette.textSecondary} fontSize={13} fontFamily={fonts.displaySemi} textAnchor="middle" letterSpacing={1.2}>
                {v.label.toUpperCase()}
              </SvgText>
            ) : null}
          </G>
        ))}
      </Svg>
    </View>
  );
});
