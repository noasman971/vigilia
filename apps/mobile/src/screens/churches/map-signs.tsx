import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { CELL } from '../../churches/map-cells';
import { MARK, MARK_MARGIN, OWN_HALO, type MarkCell as MarkCellShapes } from '../../churches/map-marks';
import { describeTiming } from '../../light/motion';
import { useAppTheme } from '../../theme/app-theme';
import { FONT } from '../../theme/typography';
import { CHURCH_MARK_SIDE, ChurchMark, type ChurchMarkKind } from './church-mark';

const SIDE = CELL + 2 * MARK_MARGIN;
const COUNT_SIZE = 13;

const isSameCell = (one: MarkCellShapes, other: MarkCellShapes): boolean =>
  one.left === other.left &&
  one.top === other.top &&
  one.edges === other.edges &&
  one.rings === other.rings &&
  one.discs === other.discs &&
  one.hollows === other.hollows &&
  one.counts.map(({ text }) => text).join() === other.counts.map(({ text }) => text).join();

/** Signes d'un carreau. Il ne se refait que si les siens changent. */
export const MarkCell = memo(
  function MarkCell({ cell }: { readonly cell: MarkCellShapes }) {
    const { colors } = useAppTheme();
    const { edges, groups, counts, hollows, hollowCrosses, rings, discs, crosses } = cell;
    const place = { left: cell.left - MARK_MARGIN, top: cell.top - MARK_MARGIN };
    return (
      <View style={[styles.placed, place]}>
        <Svg width={SIDE} height={SIDE}>
          <Path d={edges} fill={colors.background} />
          {rings !== '' && <Path d={rings} fill="none" stroke={colors.rubric} strokeWidth={MARK.ringLine} />}
          {hollows !== '' && (
            <Path d={hollows} fill="none" stroke={colors.rubric} strokeWidth={MARK.hollowLine} />
          )}
          {discs !== '' && <Path d={discs} fill={colors.rubric} />}
          {hollowCrosses !== '' && <Path d={hollowCrosses} fill={colors.rubric} />}
          {crosses !== '' && <Path d={crosses} fill={colors.background} />}
          {groups !== '' && <Path d={groups} fill={colors.ink} />}
          {counts.map(({ x, y, text }) => (
            <SvgText
              key={`${x} ${y}`}
              x={x}
              y={y + COUNT_SIZE * 0.36}
              textAnchor="middle"
              fontFamily={FONT.touchStrong}
              fontSize={COUNT_SIZE}
              fill={colors.background}
            >
              {text}
            </SvgText>
          ))}
        </Svg>
      </View>
    );
  },
  ({ cell: one }, { cell: other }) => isSameCell(one, other),
);

type PlacedProps = { readonly x: number; readonly y: number };

/** Combien l'église touchée grandit. */
const CHOSEN_SCALE = 1.75;

/** L'église touchée : son signe grandit sur place. */
export function ChosenMark({ x, y, kind }: PlacedProps & { readonly kind: ChurchMarkKind }) {
  const { duration } = useAppTheme();
  const side = CHURCH_MARK_SIDE * CHOSEN_SCALE;
  const scale = useSharedValue(1 / CHOSEN_SCALE);
  useEffect(() => scale.set(withTiming(1, describeTiming(duration.medium))), [scale, duration.medium]);
  const growth = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={[styles.placed, { left: x - side / 2, top: y - side / 2 }, growth]}>
      <ChurchMark kind={kind} scale={CHOSEN_SCALE} />
    </Animated.View>
  );
}

const OWN = { side: 2 * OWN_HALO + 2, line: 1.4, edge: 8, dot: 5.5, small: 3 } as const;
/** Trait du cercle d'une ville : des points. */
const DOTTED = '1 5';

/** Lieu d'où l'on cherche : un disque et son point pour la position du téléphone, un cercle en pointillé pour une ville. */
export function OwnMark({ x, y, isPosition }: PlacedProps & { readonly isPosition: boolean }) {
  const { colors } = useAppTheme();
  const { side, line, edge, dot, small } = OWN;
  const middle = side / 2;
  const circle = { cx: middle, cy: middle, r: OWN_HALO };
  return (
    <View style={[styles.placed, { left: x - middle, top: y - middle }]}>
      <Svg width={side} height={side}>
        {isPosition ? (
          <>
            <Circle {...circle} fill={colors.focus} opacity={0.18} />
            <Circle {...circle} fill="none" stroke={colors.focus} strokeWidth={line} />
            <Circle cx={middle} cy={middle} r={edge} fill={colors.background} />
            <Circle cx={middle} cy={middle} r={dot} fill={colors.focus} />
          </>
        ) : (
          <>
            <Circle
              {...circle}
              fill="none"
              stroke={colors.ink}
              strokeWidth={2 * line}
              strokeDasharray={DOTTED}
              strokeLinecap="round"
            />
            <Circle cx={middle} cy={middle} r={small} fill={colors.ink} />
          </>
        )}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ placed: { position: 'absolute' } });
