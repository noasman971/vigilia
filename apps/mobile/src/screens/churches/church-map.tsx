import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { ChurchDirectory } from '../../churches/church-directory';
import { writeDistance } from '../../churches/church-geometry';
import type { Church, Place } from '../../churches/church-types';
import {
  describeScale,
  moveCamera,
  placePoint,
  placeProjected,
  readBox,
  readPoint,
  zoomCamera,
  type Camera,
  type MapScale,
  type MapSize,
} from '../../churches/map-camera';
import {
  clusterEvery,
  clusterPoints,
  measureClusterRadius,
  openCluster,
  type Cluster,
} from '../../churches/map-clusters';
import { chooseScaleBar, NAME_SIZES, placeNames, type Frame, type MapName } from '../../churches/map-names';
import { measureRoads, readLevels, type MapLevel } from '../../churches/map-tiles';
import type { Library } from '../../library/library-types';
import { useAppTheme } from '../../theme/app-theme';
import { MAP_COLORS, RADIUS, type MapColors, type ThemeColors } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';
import { DRAWN, projectChurches, type Visit } from './map-visits';

const HEIGHT = 340;
const ZOOM = { closer: 0.55, wider: 1.8 } as const;
/** Doigt au plus loin d'un rond, en dp. */
const TAP_REACH = 14;
const NUMBERED = 20;
/** Un numéro par église qui a une heure, un rond creux par autre, tant qu'ils ne se touchent pas. */
const CROWD = { near: 3, most: 26, mostSilent: 80, wide: 8, gap: 13 } as const;

type ChurchMapProps = {
  readonly library: Library;
  readonly directory: ChurchDirectory;
  readonly width: number;
  readonly camera: Camera;
  readonly place: Place;
  /** Églises de la vue qui ont une heure, de la plus proche du centre à la plus loin. */
  readonly visits: readonly Visit[];
  /** Églises de la vue sans heure connue : un rond creux. */
  readonly silent: readonly Church[];
  /** Toutes les églises à dessiner, avec ou sans heure, même un peu hors de la vue. */
  readonly drawn: readonly Church[];
  /** Celles de `drawn` sans heure connue. */
  readonly silentIds: ReadonlySet<string>;
  /** Vrai : de si loin, `drawn` est vide, et la carte compte tous les points. */
  readonly isFar: boolean;
  readonly chosenId: string | null;
  readonly onMove: (camera: Camera) => void;
  readonly onChoose: (id: string) => void;
  /** Ouvre les sources de la carte et des horaires. */
  readonly onOpenSources: () => void;
};

type Crowd = Pick<ChurchMapProps, 'visits' | 'silent' | 'isFar' | 'camera'>;

/** Vrai si les églises se serrent trop pour avoir chacune son numéro. */
export function isCrowded({ visits, silent, isFar, camera }: Crowd, size: MapSize): boolean {
  const isFull = visits.length > CROWD.most || silent.length > CROWD.mostSilent;
  if (isFar || (camera.reach > CROWD.near && isFull)) return true;
  if (camera.reach <= CROWD.wide) return false;
  const map = describeScale(camera, size);
  const points = visits.map(({ church }) => placePoint(map, church));
  return points.some((one, index) =>
    points.slice(0, index).some((other) => Math.hypot(one.x - other.x, one.y - other.y) < CROWD.gap),
  );
}

export const describeMapSize = (width: number): MapSize => ({ width, height: HEIGHT });

/** Carte des églises : on la glisse, on l'écarte à deux doigts, on touche un rond. */
export function ChurchMap(props: ChurchMapProps) {
  const { width, camera, visits, silent, drawn, isFar, directory, chosenId, onMove, onChoose } = props;
  const { colors } = useAppTheme();
  const size = describeMapSize(width);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const zoom = useSharedValue(1);
  const clusters = useMemo(() => {
    const frame = { width, height: HEIGHT };
    if (!isCrowded({ visits, silent, isFar, camera }, frame)) return null;
    const { scale } = describeScale(camera, frame);
    return isFar
      ? clusterEvery(directory.points, readBox(camera, frame, DRAWN), scale)
      : clusterPoints(projectChurches(drawn), scale);
  }, [visits, silent, drawn, isFar, camera, width, directory]);

  // Les gestes s'ajoutent les uns aux autres ; la carte n'avance que de ce qu'elle n'a pas encore suivi.
  const [followed] = useState(() => createFollowed());
  const settle = (x: number, y: number, factor: number) => {
    const step = followed.advance(x, y, factor);
    if (step !== null) onMove(moveCamera(camera, size, step.x, step.y, step.zoom));
  };
  const tap = (x: number, y: number) => {
    const map = describeScale(camera, size);
    const cluster = clusters === null ? null : findNearest(clusters, map, x, y);
    if (cluster !== null) {
      if (cluster.id !== null) onChoose(cluster.id);
      else onMove(openCluster(cluster, camera, size));
      return;
    }
    if (isFar) onMove(zoomCamera({ ...readPoint(map, x, y), reach: camera.reach }, 0.35));
    const near = [...visits.map(({ church }) => church), ...silent]
      .map((church) => {
        const point = placePoint(map, church);
        return { id: church.id, distance: Math.hypot(point.x - x, point.y - y) };
      })
      .sort((one, other) => one.distance - other.distance)[0];
    if (clusters === null && near !== undefined && near.distance < 2 * TAP_REACH) onChoose(near.id);
  };
  const gesture = Gesture.Exclusive(
    Gesture.Simultaneous(
      Gesture.Pan()
        .averageTouches(true)
        .onChange((event) => {
          dx.set(dx.get() + event.changeX);
          dy.set(dy.get() + event.changeY);
        })
        .onFinalize((_event, isDone) => {
          if (isDone) scheduleOnRN(settle, dx.get(), dy.get(), zoom.get());
        }),
      Gesture.Pinch()
        .onChange((event) => zoom.set(zoom.get() * event.scaleChange))
        .onFinalize((_event, isDone) => {
          if (isDone) scheduleOnRN(settle, dx.get(), dy.get(), zoom.get());
        }),
    ),
    Gesture.Tap().onEnd((event) => scheduleOnRN(tap, event.x, event.y)),
  );
  return (
    <View style={[styles.frame, { width, height: HEIGHT, backgroundColor: colors.block }]}>
      <GestureHandlerRootView style={StyleSheet.absoluteFill}>
        <GestureDetector gesture={gesture}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel="Carte des églises. La liste est dessous."
            style={StyleSheet.absoluteFill}
          >
            {/* Une vue neuve à chaque cadre : le geste est alors déjà dans le dessin. */}
            <MovingDrawing
              key={`${camera.lat} ${camera.lon} ${camera.reach}`}
              {...props}
              {...{ dx, dy, zoom, clusters, chosenId }}
            />
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
      <MapLegend camera={camera} width={width} onOpenSources={props.onOpenSources} />
      <View style={styles.buttons}>
        <ZoomButton
          label="Agrandir la carte"
          sign="+"
          onPress={() => onMove(zoomCamera(camera, ZOOM.closer))}
        />
        <ZoomButton label="Voir plus large" sign="−" onPress={() => onMove(zoomCamera(camera, ZOOM.wider))} />
      </View>
    </View>
  );
}

/** Ce que la carte a déjà suivi des gestes, et ce qui reste à suivre. */
function createFollowed() {
  let last = { x: 0, y: 0, zoom: 1 };
  return {
    advance(x: number, y: number, zoom: number) {
      const step = { x: x - last.x, y: y - last.y, zoom: zoom / last.zoom };
      last = { x, y, zoom };
      return step.x === 0 && step.y === 0 && step.zoom === 1 ? null : step;
    },
  };
}

function findNearest(clusters: readonly Cluster[], map: MapScale, x: number, y: number): Cluster | null {
  let best: { readonly cluster: Cluster; readonly distance: number } | null = null;
  for (const cluster of clusters) {
    const point = placeProjected(map, cluster.x, cluster.y);
    const distance = Math.hypot(point.x - x, point.y - y) - measureClusterRadius(cluster.count);
    if (distance < (best?.distance ?? TAP_REACH)) best = { cluster, distance };
  }
  return best?.cluster ?? null;
}

type Shared = ReturnType<typeof useSharedValue<number>>;
type MovingDrawingProps = ChurchMapProps & {
  readonly dx: Shared;
  readonly dy: Shared;
  readonly zoom: Shared;
  readonly clusters: readonly Cluster[] | null;
};

/** Le dessin suit le doigt sans se refaire ; le cadre suivant repart de zéro. */
function MovingDrawing({ dx, dy, zoom, clusters, ...props }: MovingDrawingProps) {
  const { width, camera, visits, silent, silentIds, place, chosenId, library } = props;
  // Lus une seule fois, quand cette vue apparaît : un nouveau rendu ne déplace pas la carte sous le doigt.
  const startX = useSharedValue(() => dx.get());
  const startY = useSharedValue(() => dy.get());
  const startZoom = useSharedValue(() => zoom.get());
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: dx.get() - startX.get() },
      { translateY: dy.get() - startY.get() },
      { scale: zoom.get() / startZoom.get() },
    ],
  }));
  const wide = Math.round(width * DRAWN);
  const high = Math.round(HEIGHT * DRAWN);
  const map = { ...describeScale(camera, { width, height: HEIGHT }), width: wide, height: high };
  return (
    <Animated.View
      style={[
        styles.drawing,
        { left: (width - wide) / 2, top: (HEIGHT - high) / 2, width: wide, height: high },
        motion,
      ]}
    >
      <MapDrawing
        {...{ library, map, visits, silent, silentIds, place, clusters, chosenId }}
        reach={camera.reach}
        frameWidth={width}
      />
    </Animated.View>
  );
}

type MapDrawingProps = {
  readonly library: Library;
  readonly map: MapScale;
  readonly reach: number;
  readonly frameWidth: number;
  readonly visits: readonly Visit[];
  readonly silent: readonly Church[];
  readonly silentIds: ReadonlySet<string>;
  readonly place: Place;
  readonly clusters: readonly Cluster[] | null;
  readonly chosenId: string | null;
};

const MapDrawing = memo(function MapDrawing(props: MapDrawingProps) {
  const { library, map, reach, visits, silent, silentIds, place, clusters, chosenId, frameWidth } = props;
  const isSilent = ({ id }: Cluster) => id !== null && silentIds.has(id);
  const hollows =
    clusters === null
      ? silent.map((church) => ({ id: church.id, ...placePoint(map, church) }))
      : clusters.filter(isSilent).map(({ id, x, y }) => ({ id, ...placeProjected(map, x, y) }));
  const { name, colors } = useAppTheme();
  const paint = MAP_COLORS[name];
  const levels = readLevels(library, map, reach);
  const marks =
    clusters === null
      ? visits.map(({ church }, rank) => ({
          ...placePoint(map, church),
          radius: church.id === chosenId ? 14 : rank < NUMBERED ? 11 : 6,
          text: rank < NUMBERED ? String(rank + 1) : '',
          key: church.id,
        }))
      : clusters
          .filter((cluster) => !isSilent(cluster))
          .map(({ x, y, count, id }) => ({
            ...placeProjected(map, x, y),
            radius: measureClusterRadius(count) + (count === 1 && id !== null && id === chosenId ? 4 : 0),
            text: count === 1 ? '' : writeCount(count),
            key: `${x} ${y}`,
          }));
  const shown = marks.filter(({ x, y }) => x > -22 && x < map.width + 22 && y > -22 && y < map.height + 22);
  const own = placePoint(map, place);
  const names = placeNames(
    levels,
    reach,
    map,
    [
      ...shown.map(({ x, y, radius }): Frame => [
        x - radius - 2,
        y - radius - 2,
        2 * radius + 4,
        2 * radius + 4,
      ]),
      ...hollows.map(({ x, y }): Frame => [x - 8, y - 8, 16, 16]),
      [own.x - 9, own.y - 9, 18, 18],
      ...listLegendFrames(map, frameWidth),
    ],
    [(map.width - frameWidth) / 2, 0, frameWidth, map.height],
  );
  return (
    <Svg width={map.width} height={map.height}>
      <Rect width={map.width} height={map.height} fill={colors.block} />
      {levels.map((level) => (
        <Ground key={level.zoom} level={level} reach={reach} paint={paint} colors={colors} />
      ))}
      {names.map((place_) => (
        <NameOnMap key={`${place_.name} ${place_.x}`} place={place_} colors={colors} />
      ))}
      {hollows.map(({ id, x, y }) => (
        <Circle
          key={id}
          cx={x}
          cy={y}
          r={id === chosenId ? 9 : 6}
          fill={colors.background}
          stroke={colors.rubric}
          strokeWidth={2}
        />
      ))}
      {[...shown].reverse().map(({ key, x, y, radius, text }) => (
        <G key={key}>
          <Circle cx={x} cy={y} r={radius + 1.5} fill={colors.background} />
          <Circle cx={x} cy={y} r={radius} fill={colors.rubric} />
          {text !== '' && (
            <SvgText
              x={x}
              y={y + 4.5}
              textAnchor="middle"
              fontFamily={FONT.touchStrong}
              fontSize={clusters === null ? 11.5 : 13}
              fill={colors.background}
            >
              {text}
            </SvgText>
          )}
        </G>
      ))}
      <Path
        d={`M${own.x - 8} ${own.y}h16M${own.x} ${own.y - 8}v16`}
        stroke={colors.ink}
        strokeWidth={2.4}
        fill="none"
      />
    </Svg>
  );
});

const writeCount = (count: number): string =>
  count < 10_000 ? String(count) : `${Math.round(count / 1000)}k`;

/** Place des boutons, de l'échelle et de la mention, comptée dans le dessin qui dépasse du cadre. */
function listLegendFrames({ width, height }: MapScale, frameWidth: number): Frame[] {
  const left = (width - frameWidth) / 2;
  const bottom = (height + HEIGHT) / 2;
  return [
    [left + frameWidth - 62, bottom - 112, 62, 112],
    [left, bottom - 34, 96, 34],
    [width / 2 - 78, bottom - 20, 156, 20],
  ];
}

type GroundProps = {
  readonly level: MapLevel;
  readonly reach: number;
  readonly paint: MapColors;
  readonly colors: ThemeColors;
};

/** Un niveau du fond : le sol, les jardins, l'eau, puis les routes, bord et chaussée. */
function Ground({ level: { zoom, unit, tiles }, reach, paint, colors }: GroundProps) {
  const roads = measureRoads(zoom, reach);
  const isWideRegion = zoom === 8 && reach >= 60;
  const side = 1024 * unit;
  /** Une couche de toutes les tuiles avant la suivante : une route ne passe pas sous l'eau d'à côté. */
  const layer = (
    name: string,
    draw: (tile: MapLevel['tiles'][number]['tile']) => string | undefined,
    look: object,
  ) =>
    tiles.map(({ key, tile, x, y }) => {
      const d = draw(tile);
      return d === undefined || d === '' ? null : (
        <G key={`${name} ${key}`} transform={`translate(${x} ${y}) scale(${unit})`}>
          <Path d={d} {...look} />
        </G>
      );
    });
  const line = (stroke: string, width: number) => ({
    ...{ stroke, strokeWidth: width / unit, fill: 'none' },
    ...{ strokeLinecap: 'round', strokeLinejoin: 'round' },
  });
  return (
    <>
      {tiles.map(({ key, x, y }) => (
        <Rect key={key} x={x - 0.5} y={y - 0.5} width={side + 1} height={side + 1} fill={colors.block} />
      ))}
      {layer('v', (tile) => tile.v, { fill: paint.garden, fillRule: 'evenodd' })}
      {layer('e', (tile) => tile.e, { fill: paint.water, fillRule: 'evenodd' })}
      {layer('f', (tile) => tile.f, line(paint.water, zoom === 11 ? 3 : 1.2))}
      {!isWideRegion &&
        roads
          .map((width, rank) =>
            layer(
              `edge ${rank}`,
              (tile) => tile.r?.[rank],
              line(paint.roadEdge, width + (rank < 3 ? 1.5 : 0.9)),
            ),
          )
          .reverse()}
      {roads
        .map((width, rank) =>
          layer(
            `road ${rank}`,
            (tile) => tile.r?.[rank],
            line(isWideRegion ? paint.roadEdge : paint.road, width),
          ),
        )
        .reverse()}
      {layer('b', (tile) => tile.b, line(colors.inkSoft, 1))}
    </>
  );
}

/** Un nom, sur un halo du fond. */
function NameOnMap({ place, colors }: { readonly place: MapName; readonly colors: ThemeColors }) {
  const { name, x, y, isSoft } = place;
  const look = {
    ...{ x, y: y + 4, textAnchor: 'middle' as const },
    fontFamily: isSoft ? FONT.touch : FONT.touchStrong,
    fontSize: isSoft ? NAME_SIZES.soft : NAME_SIZES.strong,
  };
  return (
    <>
      <SvgText {...look} fill={colors.block} stroke={colors.block} strokeWidth={3.5} strokeLinejoin="round">
        {name}
      </SvgText>
      <SvgText {...look} fill={isSoft ? colors.inkSoft : colors.ink}>
        {name}
      </SvgText>
    </>
  );
}

type MapLegendProps = {
  readonly camera: Camera;
  readonly width: number;
  readonly onOpenSources: () => void;
};

/** Échelle et mention d'OpenStreetMap : elles ne bougent pas avec la carte. La mention ouvre les autres sources. */
function MapLegend({ camera, width, onOpenSources }: MapLegendProps) {
  const { colors } = useAppTheme();
  const { distance, length } = chooseScaleBar(camera.reach, width);
  return (
    <>
      <View pointerEvents="none" style={styles.scale}>
        <AppText type="tab" style={styles.legend}>
          {writeDistance(distance).replace(',0', '')}
        </AppText>
        <View style={[styles.bar, { width: length, borderColor: colors.ink }]} />
      </View>
      <View pointerEvents="box-none" style={styles.creditLine}>
        <Touchable
          accessibilityLabel="© OpenStreetMap. Sources de la carte et des horaires"
          onPress={onOpenSources}
          style={styles.credit}
        >
          <AppText type="tab" tone="inkSoft" style={styles.legend}>
            © OpenStreetMap · Sources
          </AppText>
        </Touchable>
      </View>
    </>
  );
}

type ZoomButtonProps = { readonly label: string; readonly sign: string; readonly onPress: () => void };

function ZoomButton({ label, sign, onPress }: ZoomButtonProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.zoom, { backgroundColor: colors.background }]}
    >
      <AppText type="block" family={FONT.touch} style={styles.sign}>
        {sign}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center', borderRadius: 22, overflow: 'hidden' },
  drawing: { position: 'absolute' },
  buttons: { position: 'absolute', right: 10, bottom: 10, gap: 8 },
  zoom: { borderRadius: RADIUS.round, alignItems: 'center', boxShadow: '0 1px 5px #0003' },
  sign: { textAlign: 'center' },
  scale: { position: 'absolute', left: 12, bottom: 10, gap: 2 },
  bar: { height: 5, borderWidth: 1.6, borderTopWidth: 0 },
  legend: { fontSize: 11, lineHeight: 14 },
  creditLine: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  // Les mots restent au bas de la carte ; la touche monte au-dessus d'eux.
  credit: { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 3 },
});
