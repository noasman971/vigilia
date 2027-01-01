/**
 * Aucun lieu de la FSSPX dans l'app : ni carte, ni liste, ni recherche, ni proposition (propriétaire, 28 décembre 2026 ;
 * ADR 0016). Tout par règle, quel que soit le relevé, et pour les horaires reçus en direct aussi. Pur.
 */
import { foldName, measureDistance, type Point } from './church-geometry.ts';
import type { Church } from './church-types.ts';

/** Son sigle, son nom entier, son annuaire. « Saint-Pie X » seul est le nom de bien des paroisses. */
const SIGNS =
  /f?sspx|laportelatine\.org|piusx\.org\.pl|(?:fraternit\w*|society|priesterbruderschaft|priesterbroederschap|bractw\w+|hermandad|fraternidad\w*)[^\n]{0,30}\b(?:pie|pius|pio|piusa) (?:x|the tenth)\b/u;

/**
 * Bouts de mots sans lesquels aucun signe ne se lit : les chercher dans des milliers de fiches coûte dix fois moins que `SIGNS`,
 * qui reste seul à trancher.
 */
const HINTS = {
  alone: ['sspx', 'laportelatine.org', 'piusx.org.pl'],
  bodies: ['fraternit', 'society', 'priesterbr', 'bractw', 'hermandad', 'fraternidad'],
  patrons: ['pie', 'pius', 'pio', 'piusa'].flatMap((name) => [`${name} x`, `${name} the tenth`]),
} as const;
const hasOne = (words: string, parts: readonly string[]): boolean =>
  parts.some((part) => words.includes(part));
const hasHint = (words: string): boolean =>
  hasOne(words, HINTS.alone) || (hasOne(words, HINTS.bodies) && hasOne(words, HINTS.patrons));

type Named = Pick<Church, 'name' | 'url' | 'indication' | 'note'>;

const writeWords = ({ name, url, indication = '', note = '' }: Named): string =>
  [name, url, indication, note].join('\n');

/** Vrai si l'une de ces fiches dit elle-même qu'elle est de la FSSPX. Un signe tient sur une ligne : toutes se lisent d'un coup. */
function isOneNamedExcluded(places: readonly Named[]): boolean {
  const words = foldName(places.map(writeWords).join('\n'));
  return hasHint(words) && SIGNS.test(words);
}

/** Vrai si une fiche dit elle-même qu'elle est de la FSSPX. */
export const isNamedExcluded = (place: Named): boolean => isOneNamedExcluded([place]);

/** Même lieu, en km. Plus loin, une paroisse de la même rue disparaîtrait. */
const SAME_PLACE = 0.04;
/** Le point d'une église pas encore chargée est juste à 300 m près : en km, de quoi ne pas en manquer une. */
const ROUGH_PLACE = 0.6;
/** Cases d'un centième de degré, un kilomètre du nord au sud. */
const CELL = 100;
const NEIGHBOURS = [-1, 0, 1];

export type ExcludedPlaces = {
  /** Églises qui entrent dans l'app, dans le même ordre. */
  admit<Place extends Named & Point>(churches: readonly Place[]): readonly Place[];
  /** Vrai : un lieu écarté est tout près. Charger l'église avant de la nommer. */
  isNear(point: Point): boolean;
};

/** @param places Lieux que le relevé d'OpenStreetMap a reconnus : un autre annuaire ne dit pas toujours à qui est la chapelle. */
export function describeExclusion(places: readonly (readonly [lat: number, lon: number])[]): ExcludedPlaces {
  const cells = new Map<number, Point[]>();
  /** Une case, en un seul nombre : une ligne en a moins de cent mille. */
  const nameCell = (row: number, column: number) => row * 100_000 + column;
  for (const [lat, lon] of places) {
    const cell = nameCell(Math.round(lat * CELL), Math.round(lon * CELL));
    cells.set(cell, [...(cells.get(cell) ?? []), { lat, lon }]);
  }
  const isWithin = (point: Point, distance: number): boolean => {
    const [row, column] = [Math.round(point.lat * CELL), Math.round(point.lon * CELL)];
    return NEIGHBOURS.some((down) =>
      NEIGHBOURS.some((right) =>
        cells
          .get(nameCell(row + down, column + right))
          ?.some((place) => measureDistance(place, point) < distance),
      ),
    );
  };
  return {
    admit: (churches) => {
      // Presque jamais : un seul regard sur toutes évite de les lire une à une.
      const mayBeNamed = isOneNamedExcluded(churches);
      return churches.filter(
        (church) => !(mayBeNamed && isNamedExcluded(church)) && !isWithin(church, SAME_PLACE),
      );
    },
    isNear: (point) => isWithin(point, ROUGH_PLACE),
  };
}
