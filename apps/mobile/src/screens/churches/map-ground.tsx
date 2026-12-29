import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { CELL, readCell, type Cell } from '../../churches/map-cells';
import type { MapScale } from '../../churches/map-camera';
import { NAME_SIZES, type MapName } from '../../churches/map-names';
import { measureRoads, TILE_SIDE, type MapLevel, type MapTile } from '../../churches/map-tiles';
import type { Library } from '../../library/library-types';
import { useAppTheme } from '../../theme/app-theme';
import { MAP_COLORS, type MapColors, type ThemeColors } from '../../theme/tokens';
import { FONT } from '../../theme/typography';

type GroundCellProps = {
  readonly library: Library;
  /** Échelle du dessin auquel ce carreau appartient ; la même tant que la carte glisse. */
  readonly map: MapScale;
  readonly reach: number;
  readonly cell: Cell;
};

/** Un carreau du fond. Il se dessine une fois : quand la carte glisse, il suit sans se refaire. */
export const GroundCell = memo(function GroundCell({ library, map, reach, cell }: GroundCellProps) {
  const { name, colors } = useAppTheme();
  const levels = readCell(library, map, reach, cell);
  return (
    <View style={[styles.cell, { left: cell.left, top: cell.top }]}>
      <Svg width={CELL} height={CELL}>
        <Rect width={CELL} height={CELL} fill={colors.block} />
        {levels.map((level) => (
          <Ground key={level.zoom} level={level} reach={reach} paint={MAP_COLORS[name]} colors={colors} />
        ))}
      </Svg>
    </View>
  );
});

type GroundProps = {
  readonly level: MapLevel;
  readonly reach: number;
  readonly paint: MapColors;
  readonly colors: ThemeColors;
};

/** Largeur de la vue, en km, au-delà de laquelle les routes d'une région n'ont plus qu'un trait. */
const WIDE_REGION = 60;

/** Un niveau du fond : le sol, les jardins, l'eau, puis les routes, bord et chaussée. */
function Ground({ level: { zoom, unit, tiles }, reach, paint, colors }: GroundProps) {
  const roads = measureRoads(zoom, reach);
  const isWideRegion = zoom === 8 && reach >= WIDE_REGION;
  const side = TILE_SIDE * unit;
  /** Une couche de toutes les tuiles avant la suivante : une route ne passe pas sous l'eau d'à côté. */
  const layer = (name: string, draw: (tile: MapTile) => string | undefined, look: object) =>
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
      {/* « nonzero » : un trou tourne à l'envers de son contour. Deux jardins superposés ne s'effacent donc pas l'un l'autre. */}
      {layer('v', (tile) => tile.v, { fill: paint.garden, fillRule: 'nonzero' })}
      {layer('e', (tile) => tile.e, { fill: paint.water, fillRule: 'nonzero' })}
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

/** Boîte d'un nom, en dp : large, pour qu'aucune lettre n'y soit coupée. */
const NAME_BOX = { height: 24, base: 16, letter: 0.72, margin: 12 } as const;

/** Un nom de lieu, sur un halo du fond : il se lit sur une route comme sur l'eau. */
export const NameOnMap = memo(function NameOnMap({ name, x, y, isSoft }: MapName) {
  const { colors } = useAppTheme();
  const size = isSoft ? NAME_SIZES.soft : NAME_SIZES.strong;
  const width = Math.ceil(name.length * size * NAME_BOX.letter) + NAME_BOX.margin;
  const look = {
    ...{ x: width / 2, y: NAME_BOX.base, textAnchor: 'middle' as const },
    ...{ fontFamily: isSoft ? FONT.touch : FONT.touchStrong, fontSize: size },
  };
  return (
    <View style={[styles.cell, { left: x - width / 2, top: y - NAME_BOX.height / 2 }]}>
      <Svg width={width} height={NAME_BOX.height}>
        <SvgText {...look} fill={colors.block} stroke={colors.block} strokeWidth={3.5} strokeLinejoin="round">
          {name}
        </SvgText>
        <SvgText {...look} fill={isSoft ? colors.inkSoft : colors.ink}>
          {name}
        </SvgText>
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({ cell: { position: 'absolute' } });
