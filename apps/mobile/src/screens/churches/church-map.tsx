import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Church, Place } from '../../churches/church-types';
import { describeScale, placePoint, readBox, readPoint, type MapScale } from '../../churches/map-camera';
import { CELL, describeRect, listCells, type Rect } from '../../churches/map-cells';
import { clusterPoints, projectEvery, type Cluster } from '../../churches/map-clusters';
import {
  drawMarks,
  findMark,
  measureMark,
  nameCluster,
  OWN_HALO,
  placeMarks,
  type Mark,
  type MarkKinds,
} from '../../churches/map-marks';
import {
  describeMotionLimits,
  holdMotion,
  placeLayer,
  readLayerPoint,
  shiftMotion,
  zoomMotion,
  type Board,
  type MapLayer,
  type Motion,
} from '../../churches/map-motion';
import { placeNames, type Frame } from '../../churches/map-names';
import { readLevels } from '../../churches/map-tiles';
import type { Point } from '../../churches/church-geometry';
import type { Library } from '../../library/library-types';
import { describeSlide } from '../../light/motion';
import { useAppTheme } from '../../theme/app-theme';
import type { ChurchMarkKind } from './church-mark';
import { GroundCell, NameOnMap } from './map-ground';
import { ChosenMark, MarkCell, OwnMark } from './map-signs';
import { DRAWN, projectChurches } from './map-visits';
import { isOwnPosition } from './place-words';

export type ChosenPoint = { readonly church: Church; readonly kind: ChurchMarkKind };

type ChurchMapProps = {
  readonly library: Library;
  readonly board: Board;
  readonly place: Place;
  /** Églises à dessiner, même un peu hors de la vue. */
  readonly churches: readonly Church[];
  readonly kinds: MarkKinds;
  /** De si loin, `churches` est vide, et la carte compte ces points ; `null` : elle les montre une par une. */
  readonly farPoints: readonly Float64Array[] | null;
  readonly chosen: ChosenPoint | null;
  readonly label: string;
  readonly onFollow: (epoch: number, motion: Motion, isDone: boolean) => void;
  readonly onArrive: (epoch: number, motion: Motion) => void;
  readonly onChurch: (id: string) => void;
  readonly onGroup: (group: Cluster) => void;
  /** Touche le fond : aucune église sous le doigt. */
  readonly onGround: (point: Point) => void;
};

/** Carte des églises : elle se glisse avec de l'élan, s'écarte à deux doigts ou d'un double toucher, et s'ouvre au doigt. */
export function ChurchMap(props: ChurchMapProps) {
  // Une carte neuve à chaque saut : ses gestes repartent de zéro, et le premier dessin est déjà le bon.
  return <MapSurface key={props.board.epoch} {...props} />;
}

/** La carte dit où elle en est tous les tant de dp, et tous les tant de fois sa taille. */
const REPORT = { distance: 110, zooms: 3 } as const;
/** Élan : vitesse en dp par seconde sous laquelle la carte s'arrête avec le doigt, et part gardée à chaque milliseconde. */
const THROW = { least: 90, deceleration: 0.9972 } as const;
/** Un toucher ne bouge presque pas. Deux doigts qui se lèvent après avoir zoomé en font un aussi : `hasPinched` l'écarte. */
const TAP = { most: 12, zoom: 2, wait: 260 } as const;

function MapSurface(props: ChurchMapProps) {
  const { board, label, onFollow, onArrive, onChurch, onGroup, onGround } = props;
  const { base, size, epoch, drawing, goal } = board;
  const { colors, duration } = useAppTheme();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const zoom = useSharedValue(1);
  /** Mouvements qui finissent d'eux-mêmes : la carte est arrêtée quand il n'en reste aucun. */
  const running = useSharedValue(0);
  const hasPinched = useSharedValue(false);
  const limits = useMemo(() => describeMotionLimits(base, size), [base, size]);
  const isStill = duration.medium === 0;
  const { signs, layerMap, clusters } = useSigns(props);

  const follow = (toX: number, toY: number, toZoom: number, isDone: boolean) =>
    onFollow(epoch, { x: toX, y: toY, zoom: toZoom }, isDone);
  const settle = () => {
    'worklet';
    scheduleOnRN(follow, x.get(), y.get(), zoom.get(), true);
  };
  /** Un mouvement a fini de lui-même ; un doigt posé l'aurait coupé. */
  const isLast = (isFinished?: boolean) => {
    'worklet';
    if (isFinished !== true) return false;
    running.set(running.get() - 1);
    return running.get() === 0;
  };
  const finish = (isFinished?: boolean) => {
    'worklet';
    if (isLast(isFinished)) settle();
  };
  const stop = () => {
    'worklet';
    cancelAnimation(x);
    cancelAnimation(y);
    cancelAnimation(zoom);
    running.set(0);
  };
  const glide = (to: Motion, time: number) => {
    'worklet';
    const arrive = (isFinished?: boolean) => {
      'worklet';
      if (isLast(isFinished)) scheduleOnRN(onArrive, epoch, to);
    };
    running.set(3);
    x.set(withTiming(to.x, describeSlide(time), arrive));
    y.set(withTiming(to.y, describeSlide(time), arrive));
    zoom.set(withTiming(to.zoom, describeSlide(time), arrive));
  };
  const put = (motion: Motion) => {
    'worklet';
    const held = holdMotion(motion, limits);
    x.set(held.x);
    y.set(held.y);
    zoom.set(held.zoom);
  };
  const read = (): Motion => {
    'worklet';
    return { x: x.get(), y: y.get(), zoom: zoom.get() };
  };

  useEffect(() => {
    if (goal !== null) glide(goal.motion, duration.page);
    // Une demande vaut une fois : seule une demande neuve fait glisser la carte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal]);
  useAnimatedReaction(
    () => {
      const step = (value: number) => Math.round(value / REPORT.distance);
      return `${step(x.get())} ${step(y.get())} ${Math.round(Math.log2(zoom.get()) * REPORT.zooms)}`;
    },
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(follow, x.get(), y.get(), zoom.get(), false);
    },
  );

  const tap = (left: number, top: number, motion: Motion) => {
    const point = readLayerPoint(drawing.layer, motion, size, left, top);
    const mark = findMark(signs, point.x, point.y);
    if (mark === null) onGround(readPoint(layerMap, point.x, point.y));
    else if (mark.kind !== 'group' && mark.id !== null) onChurch(mark.id);
    else {
      const group = clusters.find((cluster) => nameCluster(cluster) === mark.key);
      if (group !== undefined) onGroup(group);
    }
  };
  const [middle, center] = [size.width / 2, size.height / 2];
  const pan = Gesture.Pan()
    .withTestId('map-pan')
    .averageTouches(true)
    .onBegin(() => {
      stop();
      hasPinched.set(false);
    })
    .onChange(({ changeX, changeY }) => put(shiftMotion(read(), changeX, changeY)))
    .onEnd(({ velocityX, velocityY }) => {
      // Deux doigts ne se lèvent jamais ensemble : le dernier parti lancerait la carte de travers.
      const isThrown = !isStill && !hasPinched.get() && Math.hypot(velocityX, velocityY) > THROW.least;
      if (!isThrown) return settle();
      running.set(2);
      const decay = { deceleration: THROW.deceleration, reduceMotion: ReduceMotion.Never };
      x.set(withDecay({ ...decay, velocity: velocityX }, finish));
      const { south, north } = limits;
      const clamp: [number, number] = [south * zoom.get(), north * zoom.get()];
      y.set(withDecay({ ...decay, velocity: velocityY, clamp }, finish));
    })
    .onFinalize((_event, isDone) => {
      // Un doigt posé a pu arrêter l'élan sans glisser.
      if (!isDone) settle();
    });
  const pinch = Gesture.Pinch()
    .withTestId('map-pinch')
    .onStart(() => {
      stop();
      hasPinched.set(true);
    })
    .onChange(({ scaleChange, focalX, focalY }) =>
      put(zoomMotion(read(), focalX - middle, focalY - center, scaleChange, limits)),
    )
    .onFinalize((_event, isDone) => {
      if (isDone) settle();
    });
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDelay(TAP.wait)
    .maxDistance(TAP.most)
    .onEnd((event) => {
      if (hasPinched.get()) return;
      const next = zoomMotion(read(), event.x - middle, event.y - center, TAP.zoom, limits);
      glide(holdMotion(next, limits), duration.medium);
    });
  const singleTap = Gesture.Tap()
    .withTestId('map-tap')
    .maxDistance(TAP.most)
    .onEnd((event) => {
      if (!hasPinched.get()) scheduleOnRN(tap, event.x, event.y, read());
    });
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, pinch, Gesture.Exclusive(doubleTap, singleTap))}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        style={[styles.frame, size, { backgroundColor: colors.block }]}
      >
        <MapDrawing key={drawing.layer.id} {...props} {...{ x, y, zoom, signs, layerMap }} />
      </View>
    </GestureDetector>
  );
}

/** Ce qui se dessine autour de la vue, en dp : le doigt ne découvre pas tout de suite un bord nu. */
const MARGIN = { cells: CELL / 2, signs: CELL } as const;

const grow = ({ left, top, width, height }: Rect, by: number): Rect => ({
  ...{ left: left - by, top: top - by },
  ...{ width: width + 2 * by, height: height + 2 * by },
});
const isInside = ({ left, top, width, height }: Rect, { x, y }: Mark): boolean =>
  x > left && x < left + width && y > top && y < top + height;

/** Signes du dessin en cours. Ils se regroupent à son échelle : rien ne change tant que la carte glisse. */
function useSigns({ board, churches, kinds, farPoints, chosen }: ChurchMapProps) {
  const { size, camera, drawing } = board;
  const { layer, seen } = drawing;
  const layerMap = useMemo(() => describeScale(layer.camera, size), [layer, size]);
  // Des points par dizaines de milliers : seuls ceux d'autour, relus quand la vue change.
  const farBox = farPoints === null ? null : camera;
  const clusters = useMemo(() => {
    const points =
      farPoints !== null && farBox !== null
        ? projectEvery(farPoints, readBox(farBox, size, DRAWN))
        : projectChurches(churches);
    return clusterPoints(points, layerMap.scale);
  }, [farPoints, farBox, churches, layerMap, size]);
  const chosenId = chosen === null ? null : chosen.church.id;
  const every = useMemo(
    () => placeMarks(clusters, layerMap, kinds, chosenId),
    [clusters, layerMap, kinds, chosenId],
  );
  const signs = useMemo(() => {
    const around = grow(seen, MARGIN.signs);
    return every.filter((mark) => isInside(around, mark));
  }, [every, seen]);
  return { signs, clusters, layerMap };
}

type MapDrawingProps = ChurchMapProps & {
  readonly x: SharedValue<number>;
  readonly y: SharedValue<number>;
  readonly zoom: SharedValue<number>;
  readonly signs: readonly Mark[];
  readonly layerMap: MapScale;
};

/** Un dessin à une échelle. Il suit les doigts sans se refaire ; seuls les carreaux qui entrent s'ajoutent. */
function MapDrawing(props: MapDrawingProps) {
  const { library, board, place, chosen, x, y, zoom, signs, layerMap } = props;
  const { layer, seen } = board.drawing;
  const { reach } = layer.camera;
  const cells = useMemo(() => listCells(seen, MARGIN.cells), [seen]);
  const drawn = useMemo(() => drawMarks(signs), [signs]);
  const follow = useFollowing(layer, x, y, zoom);
  const own = placePoint(layerMap, place);
  const point = chosen === null ? null : placePoint(layerMap, chosen.church);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, follow]}>
      {cells.map((cell) => (
        <GroundCell key={cell.key} {...{ library, cell, reach }} map={layerMap} />
      ))}
      <Names {...{ library, reach, seen, signs }} map={layerMap} own={own} />
      <OwnMark {...own} isPosition={isOwnPosition(place)} />
      {drawn.map((cell) => (
        <MarkCell key={cell.key} cell={cell} />
      ))}
      {chosen !== null && point !== null && (
        <ChosenMark key={chosen.church.id} x={point.x} y={point.y} kind={chosen.kind} />
      )}
    </Animated.View>
  );
}

function useFollowing(
  { start }: MapLayer,
  x: SharedValue<number>,
  y: SharedValue<number>,
  zoom: SharedValue<number>,
) {
  return useAnimatedStyle(() => {
    const now = { x: x.get(), y: y.get(), zoom: zoom.get() };
    const { x: translateX, y: translateY, scale } = placeLayer(start, now);
    return { transform: [{ translateX }, { translateY }, { scale }] };
  });
}

type NamesProps = {
  readonly library: Library;
  readonly map: MapScale;
  readonly reach: number;
  readonly seen: Rect;
  readonly signs: readonly Mark[];
  readonly own: { readonly x: number; readonly y: number };
};

/** Noms des lieux de la vue, là où aucun signe ne les couvre. */
const Names = memo(function Names({ library, map, reach, seen, signs, own }: NamesProps) {
  const names = useMemo(() => {
    const region = grow(seen, MARGIN.cells);
    const { left, top } = region;
    const cover = (x: number, y: number, half: number): Frame => [
      ...([x - left - half, y - top - half] as const),
      ...([2 * half, 2 * half] as const),
    ];
    const taken = signs.map((mark) => cover(mark.x, mark.y, measureMark(mark) + 2));
    const levels = readLevels(library, describeRect(map, region), reach);
    return placeNames(levels, reach, region, [...taken, cover(own.x, own.y, OWN_HALO)]).map((name) => ({
      ...name,
      ...{ x: name.x + left, y: name.y + top },
    }));
  }, [library, map, reach, seen, signs, own.x, own.y]);
  return names.map((name) => <NameOnMap key={name.name} {...name} />);
});

const styles = StyleSheet.create({ frame: { overflow: 'hidden' } });
