import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Text } from 'react-native-svg';
import type { RosaryStep } from '../../devotions/rosary-steps';
import { describeLitBead } from '../../light/lamp-color';
import { LampHalo } from '../../light/lamp-halo';
import { describeTiming } from '../../light/motion';
import { useAppTheme } from '../../theme/app-theme';
import { STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import {
  describeRingAt,
  describeRosaryRing,
  type RingBeadView,
  type RingPoint,
  type RingSizes,
} from './rosary-ring';

const HALO_RADIUS = 104;
/** Traits hors de la dizaine en cours ; un trait déjà passé est plus épais, sa couleur ne dit pas tout. */
const TICK_STROKE = { said: 2.6, next: 1.3 } as const;
/** Croix de Malte des missels, seul signe que « Vigilia Signes » contient. */
const CROSS = { sign: '✠', size: 18, baseline: 6 } as const;
/** La lampe prend souffle sur le nouveau grain : petite, un peu trop grande, puis à sa taille. */
const BREATH = { from: 0.55, over: 1.25, rise: 0.45 } as const;

type RingViewProps = {
  readonly width: number;
  readonly height: number;
  readonly step: RosaryStep;
  readonly color: LiturgicalColor | null;
  /** Distance de la lampe au texte le plus proche. */
  readonly inkDistance: number;
};

/** Le chapelet au bord de la page. Un dessin : tout ce qu'il dit, la phrase du lecteur d'écran le dit. */
export function RingView({ width, height, step, color, inkDistance }: RingViewProps) {
  const { name, colors, shape } = useAppTheme();
  const ring = describeRosaryRing({ width, height, isTablet: shape.isTablet });
  const { beads, lamp } = describeRingAt(ring, step);
  const lit = describeLitBead(name, color);
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {color !== null && <Lamp place={lamp} color={color} inkDistance={inkDistance} />}
      <Svg width={width} height={height}>
        <Path d={ring.cord} fill="none" stroke={colors.hairline} strokeWidth={STROKE.hair} />
        <Circle cx={ring.cross.x} cy={ring.cross.y} r={ring.sizes.crossDisc} fill={colors.background} />
        <Text
          x={ring.cross.x}
          y={ring.cross.y + CROSS.baseline}
          textAnchor="middle"
          fontFamily={FONT.signs}
          fontSize={CROSS.size}
          fill={step.kind === 'frame' ? colors.rubric : colors.ink}
        >
          {CROSS.sign}
        </Text>
        {beads.map((bead) => (
          <Bead key={`${bead.decade}-${bead.ave ?? 0}`} bead={bead} sizes={ring.sizes} litFill={lit.fill} />
        ))}
        <Circle
          cx={lamp.x}
          cy={lamp.y}
          r={ring.sizes.lampRing}
          fill="none"
          stroke={lit.ring}
          strokeWidth={STROKE.contour}
        />
      </Svg>
    </View>
  );
}

type BeadProps = { readonly bead: RingBeadView; readonly sizes: RingSizes; readonly litFill: string };

/** Un grain de la dizaine en cours, rond ou en losange ; ailleurs, un trait en travers du fil. */
function Bead({ bead, sizes, litFill }: BeadProps) {
  const { colors } = useAppTheme();
  const { x, y, normal, ave, shape, state } = bead;
  if (shape === 'tick') {
    const half = ave === null ? sizes.paterTick : sizes.aveTick;
    const [dx, dy] = [normal.x * half, normal.y * half];
    const isSaid = state !== 'next';
    return (
      <Path
        d={`M${x - dx} ${y - dy} L${x + dx} ${y + dy}`}
        stroke={isSaid ? colors.ink : colors.contour}
        strokeWidth={isSaid ? TICK_STROKE.said : TICK_STROKE.next}
      />
    );
  }
  const fill = { said: colors.ink, now: litFill, next: colors.background }[state];
  const look = { fill, stroke: colors.ink, strokeWidth: STROKE.contour };
  if (ave !== null) return <Circle cx={x} cy={y} r={sizes.ave} {...look} />;
  const { pater } = sizes;
  return (
    <Path d={`M${x} ${y - pater} L${x + pater} ${y} L${x} ${y + pater} L${x - pater} ${y} Z`} {...look} />
  );
}

type LampProps = {
  readonly place: RingPoint;
  readonly color: LiturgicalColor;
  readonly inkDistance: number;
};

/** La lueur passe d'un grain à l'autre. Elle seule bouge, par `transform` et `opacity` : aucun dessin animé. */
function Lamp({ place: { x, y }, color, inkDistance }: LampProps) {
  const { duration } = useAppTheme();
  const left = useSharedValue(x);
  const top = useSharedValue(y);
  const breath = useSharedValue(1);
  const isPlaced = useRef(false);

  useEffect(() => {
    const travel = describeTiming(duration.medium);
    left.set(withTiming(x, travel));
    top.set(withTiming(y, travel));
    // Ni à l'ouverture de l'écran, ni quand le mouvement est réduit.
    if (isPlaced.current && duration.slow > 0) {
      breath.set(
        withSequence(
          withTiming(BREATH.from, describeTiming(0)),
          withTiming(BREATH.over, describeTiming(duration.slow * BREATH.rise)),
          withTiming(1, describeTiming(duration.slow * (1 - BREATH.rise))),
        ),
      );
    }
    isPlaced.current = true;
  }, [x, y, duration.medium, duration.slow, left, top, breath]);

  const motion = useAnimatedStyle(() => ({
    opacity: Math.min(1, breath.get()),
    transform: [{ translateX: left.get() }, { translateY: top.get() }, { scale: breath.get() }],
  }));
  return (
    <Animated.View style={[styles.lamp, motion]}>
      <LampHalo
        color={color}
        radius={HALO_RADIUS}
        base="background"
        ink={{ inkSoft: inkDistance, rubric: inkDistance }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ lamp: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 } });
