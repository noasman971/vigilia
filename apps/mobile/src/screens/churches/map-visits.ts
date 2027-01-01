/** Églises d'une carte, avec leur prochaine confession. Pur. */
import type { ChurchDirectory } from '../../churches/church-directory.ts';
import { FAR } from '../../churches/church-directory.ts';
import { measureDistance, projectLat, projectLon, type Point } from '../../churches/church-geometry.ts';
import { isOld, writeConfession } from '../../churches/church-times.ts';
import type { Church, Place, Slot } from '../../churches/church-types.ts';
import { createClock, findComing } from '../../churches/coming-confession.ts';
import {
  describeScale,
  frameChurches,
  placePoint,
  readBox,
  type Camera,
  type MapSize,
} from '../../churches/map-camera.ts';
import type { ProjectedPoint } from '../../churches/map-clusters.ts';

export type Visit = {
  /** La fiche qui donne l'heure ; une autre fiche de la même église peut être celle de l'annuaire. */
  readonly church: Church;
  /** Identifiant de cette église dans l'annuaire. */
  readonly shownId: string;
  /** `null` : aucune heure connue. Seulement avec le filtre de la messe traditionnelle, qui montre tous ses lieux. */
  readonly slot: Slot | null;
  /** « Confession : aujourd'hui de 12 h 45 à 13 h 30 ». */
  readonly when: string | null;
  readonly isOld: boolean;
  /** Distance au lieu choisi, en km. */
  readonly distance: number;
};

export type VisitFilter = {
  /** Jour cherché : 0 aujourd'hui, 1 demain… `null` : tous. */
  readonly day: number | null;
  readonly onlyTraditional: boolean;
};

/** Églises de l'annuaire qui répondent au filtre, avec leur heure. */
export function listVisits(
  directory: ChurchDirectory,
  churches: readonly Church[],
  { day, onlyTraditional }: VisitFilter,
  place: Place,
  now: Date,
): readonly Visit[] {
  const clock = createClock(now);
  return churches.flatMap((church): Visit[] => {
    if (onlyTraditional && !church.isTraditional) return [];
    const coming = findComing(directory, church, clock, ([ahead]) => day === null || ahead === day);
    const known = { shownId: church.id, distance: measureDistance(church, place) };
    if (coming === null) {
      const isListed = onlyTraditional && day === null;
      return isListed ? [{ ...known, church, slot: null, when: null, isOld: false }] : [];
    }
    const { church: own, slot, now: local } = coming;
    return [
      { ...known, church: own, slot, when: writeConfession(slot, local), isOld: isOld(own, local.date) },
    ];
  });
}

/** Fuseau de l'église la plus proche d'un point : la date des jours à choisir est celle de là-bas. Sans elle, celui du téléphone. */
export function findTimeZone(churches: readonly Church[], point: Point): string {
  let best: { readonly timeZone: string; readonly distance: number } | null = null;
  for (const { source, lat, lon, timeZone } of churches) {
    // OpenStreetMap ne donne pas de fuseau.
    if (source === 'o') continue;
    const distance = measureDistance({ lat, lon }, point);
    if (best === null || distance < best.distance) best = { timeZone, distance };
  }
  return best !== null && best.distance < FAR
    ? best.timeZone
    : new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Au plus loin où le cadre de départ s'élargit pour des églises qui ont une heure, en km. */
const WIDENED = 15;

/** Cadre de départ : une douzaine d'églises, et si possible de celles qui ont une heure ; ou celles de la messe traditionnelle. */
export function frameStart(
  directory: ChurchDirectory,
  place: Place,
  onlyTraditional: boolean,
  { width, height }: MapSize,
): Camera {
  const listPoints = () => directory.listTraditional().flatMap(({ lat, lon }) => [lat, lon]);
  const camera = frameChurches(place, onlyTraditional ? [Float64Array.from(listPoints())] : directory.points);
  const timed = onlyTraditional ? camera : frameChurches(place, directory.timedPoints);
  const reach = Math.max(camera.reach, Math.min(WIDENED, timed.reach));
  // La demi-largeur compte : sur une carte plus large que haute, une église au nord sortirait du cadre.
  return { ...camera, reach: reach * Math.max(1, width / height) };
}

/** La carte se dessine plus grande que son cadre : un geste ne montre pas tout de suite un bord nu. */
export const DRAWN = 1.7;

/** Nombre d'églises dans le cadre. */
export function countInView(points: readonly Float64Array[], camera: Camera, size: MapSize): number {
  const [south, west, north, east] = readBox(camera, size);
  let count = 0;
  for (const list of points) {
    for (let index = 0, end = list.length; index < end; index += 2) {
      const lat = list[index] ?? NaN;
      if (!(lat > south && lat < north)) continue;
      const lon = list[index + 1] ?? NaN;
      if (lon > west && lon < east) count++;
    }
  }
  return count;
}

/** Au plus d'églises ouvertes une par une. Au-delà, le téléphone peinerait, et la carte ne montre plus que des ronds. */
const MOST = 2500;

/** Vrai : vues de si loin, les églises se comptent, sans s'ouvrir. */
export const isFarView = (directory: ChurchDirectory, camera: Camera, size: MapSize): boolean =>
  camera.reach > FAR || countInView(directory.points, camera, size) > MOST;

/** Églises du cadre et de ce que la carte dessine autour : aucune autre ne se calcule. */
export const listDrawnChurches = (
  directory: ChurchDirectory,
  camera: Camera,
  { width, height }: MapSize,
): readonly Church[] => directory.loadAround(camera, camera.reach * DRAWN * Math.max(1, height / width));

const EDGE = 4;

/**
 * Ce que montre l'écran, du plus proche au plus loin.
 * @param size Cadre de la carte. `null` : aucune carte, tout ce qui est à moins de `camera.reach`.
 */
export function selectInView<T extends { readonly church: Church }>(
  items: readonly T[],
  camera: Camera,
  size: MapSize | null,
): readonly T[] {
  const map = size === null ? null : describeScale(camera, size);
  const isIn = (church: Church, distance: number): boolean => {
    if (map === null) return distance <= camera.reach;
    const { x, y } = placePoint(map, church);
    return x > EDGE && x < map.width - EDGE && y > EDGE && y < map.height - EDGE;
  };
  return items
    .map((item) => ({ item, distance: measureDistance(item.church, camera) }))
    .filter(({ item, distance }) => isIn(item.church, distance))
    .sort((one, other) => one.distance - other.distance)
    .map(({ item }) => item);
}

export function* projectChurches(churches: readonly Church[]): Generator<ProjectedPoint> {
  for (const { id, lat, lon } of churches) yield { x: projectLon(lon), y: projectLat(lat), id };
}
