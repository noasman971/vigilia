import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import type { BeadCount } from '../../devotions/rosary-forms';
import { useAppTheme } from '../../theme/app-theme';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { measureRingWidth } from './rosary-layout';
import {
  RING_CIRCLE,
  RING_MEDAL,
  RING_VIEW,
  type BeadState,
  type RingBead,
  type RingDrawing,
} from './rosary-ring';

/** Épaisseurs et corps, dans la grille du dessin. */
const LINE = { cord: 1.5, bead: 1.3, cross: 5 } as const;
/** « 3 » puis « sur 10 » : le plafond garde le compte dans le tour, en grand texte. */
const COUNT = { rank: 40, largestRank: 66, of: 17, largestOf: 28 } as const;

type RingViewProps = {
  readonly drawing: RingDrawing;
  readonly count: BeadCount | null;
  /** Hauteur du chapelet de cinq dizaines ; un autre suit la même échelle. */
  readonly height: number;
};

/** Le chapelet, le compte au centre. Un dessin : tout ce qu'il dit, la phrase du lecteur d'écran le dit. */
export function RingView({ drawing, count, height: fullHeight }: RingViewProps) {
  const { colors } = useAppTheme();
  const { beads, cross, medal, crossPath, cordPath, height: gridHeight } = drawing;
  const medalPaint = useBeadPaint(medal);
  const width = measureRingWidth(fullHeight);
  const { x, y, width: gridWidth } = RING_VIEW;
  // Un pendant plus court raccourcit le dessin, sans changer la taille des grains.
  const scale = fullHeight / RING_VIEW.height;
  const height = gridHeight * scale;
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`${x} ${y} ${gridWidth} ${gridHeight}`}>
        <Path d={cordPath} fill="none" stroke={colors.hairline} strokeWidth={LINE.cord} />
        <Path
          d={crossPath}
          fill="none"
          stroke={cross === 'now' ? colors.rubric : colors.inkSoft}
          strokeWidth={LINE.cross}
          strokeLinecap="round"
        />
        <Ellipse
          cx={RING_MEDAL.x}
          cy={RING_MEDAL.y}
          rx={RING_MEDAL.rx}
          ry={RING_MEDAL.ry}
          {...medalPaint}
          strokeWidth={LINE.bead}
        />
        {beads.map((bead) => (
          <Bead key={bead.key} bead={bead} />
        ))}
      </Svg>
      {count !== null && <RingCount count={count} scale={scale} />}
    </View>
  );
}

/** Encres d'un grain : vide, déjà dit, ou celui qu'on prie, en rouge. */
function useBeadPaint(state: BeadState): { readonly fill: string; readonly stroke: string } {
  const { colors } = useAppTheme();
  const fill = { next: colors.block, said: colors.inkSoft, now: colors.rubric }[state];
  return { fill, stroke: state === 'now' ? colors.rubric : colors.inkSoft };
}

function Bead({ bead: { x, y, radius, state } }: { readonly bead: RingBead }) {
  return <Circle cx={x} cy={y} r={radius} {...useBeadPaint(state)} strokeWidth={LINE.bead} />;
}

type RingCountProps = {
  readonly count: BeadCount;
  /** Dp pour une unité du dessin. */
  readonly scale: number;
};

function RingCount({ count, scale }: RingCountProps) {
  const { shape } = useAppTheme();
  const side = 2 * RING_CIRCLE.radius * scale;
  const rank = Math.min(COUNT.rank * shape.fontScale, COUNT.largestRank) * scale;
  const of = Math.min(COUNT.of * shape.fontScale, COUNT.largestOf) * scale;
  const place = {
    left: (RING_CIRCLE.x - RING_CIRCLE.radius - RING_VIEW.x) * scale,
    top: (RING_CIRCLE.y - RING_CIRCLE.radius) * scale,
    width: side,
    height: side,
  };
  return (
    <View style={[styles.count, place]}>
      <AppText
        type="count"
        family={FONT.touchStrong}
        numerals="lining"
        style={{ fontSize: rank, lineHeight: rank * 1.2 }}
      >
        {String(count.rank)}
      </AppText>
      <AppText type="small" family={FONT.text} tone="inkSoft" style={{ fontSize: of, lineHeight: of * 1.3 }}>
        {`sur ${count.of}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  count: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
