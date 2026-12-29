/** Églises d'une carte, avec leur prochaine confession. Pur. */
import type { ChurchDirectory } from '../../churches/church-directory.ts';
import { FAR } from '../../churches/church-directory.ts';
import {
  isOngoing,
  isSlotWanted,
  isWanted,
  wantsHour,
  wantsTraditional,
  type ChurchFilter,
} from '../../churches/church-filter.ts';
import { measureDistance, projectLat, projectLon, type Point } from '../../churches/church-geometry.ts';
import { isOld, writeConfession } from '../../churches/church-times.ts';
import type { Box, Church, Slot } from '../../churches/church-types.ts';
import { createClock, findComing } from '../../churches/coming-confession.ts';
import {
  centerOn,
  describeScale,
  describeSeen,
  fitCamera,
  frameChurches,
  LIMITS,
  readBox,
  readPoint,
  readSeenCenter,
  type Camera,
  type MapCover,
  type MapSize,
} from '../../churches/map-camera.ts';
import { openCluster, type Cluster, type ProjectedPoint } from '../../churches/map-clusters.ts';

export type Visit = {
  /** La fiche qui donne l'heure ; une autre fiche de la même église peut être celle de l'annuaire. */
  readonly church: Church;
  /** Identifiant de cette église dans l'annuaire. */
  readonly shownId: string;
  readonly slot: Slot;
  /** « Confession : aujourd'hui de 12 h 45 à 13 h 30 ». */
  readonly when: string;
  /** Vrai : on y confesse en ce moment. */
  readonly isNow: boolean;
  readonly isOld: boolean;
  /** Distance au lieu choisi, en km. */
  readonly distance: number;
};

export type SortedChurches = {
  /** Églises qui ont une heure connue. */
  readonly visits: readonly Visit[];
  /** Les autres ; vide si le filtre demande une heure. */
  readonly silent: readonly Church[];
};

/** Églises qui répondent au filtre, avec leur prochaine heure si elle est connue. */
export function sortChurches(
  directory: ChurchDirectory,
  churches: readonly Church[],
  filter: ChurchFilter,
  place: Point,
  now: Date,
): SortedChurches {
  const clock = createClock(now);
  const visits: Visit[] = [];
  const silent: Church[] = [];
  const hasSilent = !wantsHour(filter);
  for (const church of churches) {
    if (!isWanted(filter, church)) continue;
    const coming = findComing(directory, church, clock, (slot, local) => isSlotWanted(filter, slot, local));
    if (coming === null) {
      if (hasSilent) silent.push(church);
      continue;
    }
    const { church: own, slot, now: local } = coming;
    visits.push({
      ...{ shownId: church.id, church: own, slot, when: writeConfession(slot, local) },
      ...{ isNow: isOngoing(slot, local), isOld: isOld(own, local.date) },
      distance: measureDistance(church, place),
    });
  }
  return { visits, silent };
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

/** Ce que la carte montre, et ce que le champ et le panneau en couvrent. */
export type MapView = { readonly camera: Camera; readonly size: MapSize; readonly cover: MapCover };

/** Au plus loin où le cadre de départ s'élargit pour des églises qui ont une heure, en km. */
const WIDENED = 15;

/** Cadre de départ : une douzaine d'églises, et si possible de celles qui ont une heure ; ou celles de la messe traditionnelle. */
export function frameStart(
  directory: ChurchDirectory,
  place: Point,
  filter: ChurchFilter,
  size: MapSize,
  cover: MapCover,
): Camera {
  const frame = (points: readonly Float64Array[]) => frameChurches(place, points).reach;
  const listWanted = () =>
    directory
      .listTraditional()
      .filter((church) => isWanted(filter, church))
      .flatMap(({ lat, lon }) => [lat, lon]);
  const reach = wantsTraditional(filter)
    ? frame([Float64Array.from(listWanted())])
    : Math.max(frame(directory.points), Math.min(WIDENED, frame(directory.timedPoints)));
  // La distance doit tenir de chaque côté dans ce qui se voit, en hauteur aussi.
  const { width, height } = describeSeen(size, cover);
  return fitCamera({ ...place, reach: (reach * width) / Math.min(width, height) }, size, cover);
}

/** La carte se dessine plus grande que son cadre : un geste ne montre pas tout de suite un bord nu. */
export const DRAWN = 1.5;

const isWithin = ([south, west, north, east]: Box, { lat, lon }: Point): boolean =>
  lat > south && lat < north && lon > west && lon < east;

/** Lieux de ce qui se voit : ni sous le champ, ni sous le panneau. */
function readSeenBox({ camera, size, cover }: MapView): Box {
  const map = describeScale(camera, size);
  const first = readPoint(map, cover.left + EDGE, cover.top + EDGE);
  const last = readPoint(map, size.width - cover.right - EDGE, size.height - cover.bottom - EDGE);
  return [last.lat, first.lon, first.lat, last.lon];
}
const EDGE = 4;

export const isInView = (point: Point, view: MapView): boolean => isWithin(readSeenBox(view), point);

function countWithin(points: readonly Float64Array[], [south, west, north, east]: Box): number {
  let count = 0;
  for (const list of points) {
    for (let index = 0; index < list.length; index += 2) {
      const lat = list[index] ?? NaN;
      if (!(lat > south && lat < north)) continue;
      const lon = list[index + 1] ?? NaN;
      if (lon > west && lon < east) count++;
    }
  }
  return count;
}

/** Nombre d'églises dans ce qui se voit. */
export const countInView = (points: readonly Float64Array[], view: MapView): number =>
  countWithin(points, readSeenBox(view));

/** Au plus d'églises ouvertes une par une. Au-delà, le téléphone peinerait, et la carte ne montre plus que des ronds. */
const MOST = 2500;

/** Vrai : vues de si loin, les églises se comptent, sans s'ouvrir. */
export const isFarView = (directory: ChurchDirectory, camera: Camera, size: MapSize): boolean =>
  camera.reach > FAR || countWithin(directory.points, readBox(camera, size)) > MOST;

/** Églises du cadre et de ce que la carte dessine autour : aucune autre ne se calcule. */
export function listDrawnChurches(
  directory: ChurchDirectory,
  camera: Camera,
  size: MapSize,
): readonly Church[] {
  const box = readBox(camera, size, DRAWN);
  return directory
    .loadAround(camera, camera.reach * DRAWN * Math.max(1, size.height / size.width))
    .filter((church) => isWithin(box, church));
}

type Listed = { readonly church: Church };
const sortByDistance = <T extends Listed>(items: readonly T[], from: Point): readonly T[] =>
  items
    .map((item) => ({ item, distance: measureDistance(item.church, from) }))
    .sort((one, other) => one.distance - other.distance)
    .map(({ item }) => item);

/** Ce que montre la carte, du plus proche au plus loin du lieu : l'ordre des distances que la liste écrit. */
export function selectInView<T extends Listed>(
  items: readonly T[],
  view: MapView,
  place: Point,
): readonly T[] {
  const box = readSeenBox(view);
  return sortByDistance(
    items.filter(({ church }) => isWithin(box, church)),
    place,
  );
}

/** Sans carte : tout ce qui est à moins de `reach` km du lieu, du plus proche au plus loin. */
export const selectWithin = <T extends Listed>(
  items: readonly T[],
  place: Point,
  reach: number,
): readonly T[] =>
  sortByDistance(
    items.filter(({ church }) => measureDistance(church, place) <= reach),
    place,
  );

/** De combien la vue s'élargit à chaque essai, et jusqu'où pour les lieux de la messe traditionnelle, en km. */
const STEP = 1.6;
const FARTHEST_TRADITIONAL = 4000;

/** Vue élargie jusqu'à la première église qui répond au filtre ; `null` : aucune à portée. */
export function widenToMatch(
  directory: ChurchDirectory,
  view: MapView,
  filter: ChurchFilter,
  place: Point,
  now: Date,
): Camera | null {
  const { size, cover } = view;
  const center = readSeenCenter(view.camera, size, cover);
  const rare = wantsTraditional(filter)
    ? sortChurches(directory, directory.listTraditional(), filter, place, now)
    : null;
  for (let reach = view.camera.reach * STEP; reach < FARTHEST_TRADITIONAL; reach *= STEP) {
    const camera = centerOn(center, reach, size, cover);
    if (rare === null && isFarView(directory, camera, size)) return null;
    const { visits, silent } =
      rare ?? sortChurches(directory, listDrawnChurches(directory, camera, size), filter, place, now);
    const box = readSeenBox({ ...view, camera });
    if ([...visits.map(({ church }) => church), ...silent].some((church) => isWithin(box, church)))
      return camera;
  }
  return null;
}

/** Un groupe qui n'occupe presque rien : la carte se rapproche de moitié à chaque toucher, jusqu'à son plus près. */
const CLOSER = 0.5;

/** Vue qui ouvre un groupe touché ; `null` : la carte est déjà au plus près, et la liste seule peut les séparer. */
export function openGroup(group: Cluster, { camera, size, cover }: MapView): Camera | null {
  const seen = describeSeen(size, cover);
  const seenReach = (camera.reach * seen.width) / size.width;
  const opened = fitCamera(openCluster(group, { ...camera, reach: seenReach }, seen), size, cover);
  if (opened.reach < camera.reach * OPENED) return opened;
  if (camera.reach <= LIMITS.closest / OPENED) return null;
  return centerOn(opened, Math.max(LIMITS.closest, camera.reach * CLOSER), size, cover);
}
/** En dessous de cette part, la vue s'est vraiment rapprochée. */
const OPENED = 0.9;

export function* projectChurches(churches: readonly Church[]): Generator<ProjectedPoint> {
  for (const { id, lat, lon } of churches) yield { x: projectLon(lon), y: projectLat(lat), id };
}
