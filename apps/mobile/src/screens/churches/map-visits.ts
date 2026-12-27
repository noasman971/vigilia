/** Églises d'une carte, avec leur prochaine confession. Pur. */
import type { ChurchDirectory } from '../../churches/church-directory.ts';
import { FAR } from '../../churches/church-directory.ts';
import { measureDistance, projectLat, projectLon } from '../../churches/church-geometry.ts';
import { isOld, listComingSlots, readLocalTime, writeSlot } from '../../churches/church-times.ts';
import type { Church, Place, Slot } from '../../churches/church-types.ts';
import { describeScale, placePoint, type Camera, type MapSize } from '../../churches/map-camera.ts';
import type { ProjectedPoint } from '../../churches/map-clusters.ts';

export type Visit = {
  readonly church: Church;
  readonly slot: Slot;
  /** « Aujourd'hui de 12 h 45 à 13 h 30 ». */
  readonly when: string;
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
  const clocks = new Map<string, ReturnType<typeof readLocalTime>>();
  return churches.flatMap((church): Visit[] => {
    if (onlyTraditional && !church.isTraditional) return [];
    const local = clocks.get(church.timeZone) ?? readLocalTime(church.timeZone, now);
    clocks.set(church.timeZone, local);
    const slot = listComingSlots(church, local, directory.releaseDate).find(
      ([ahead]) => day === null || ahead === day,
    );
    if (slot === undefined) return [];
    const distance = measureDistance(church, place);
    return [{ church, slot, when: writeSlot(slot, local), isOld: isOld(church, local.date), distance }];
  });
}

const EDGE = 4;

/** Ce qui tombe dans le cadre, du centre vers les bords. De trop loin, rien : la carte compte les églises. */
export function selectInView<T extends { readonly church: Church }>(
  items: readonly T[],
  camera: Camera,
  size: MapSize,
): readonly T[] {
  if (camera.reach > FAR) return [];
  const map = describeScale(camera, size);
  return items
    .filter(({ church }) => {
      const { x, y } = placePoint(map, church);
      return x > EDGE && x < size.width - EDGE && y > EDGE && y < size.height - EDGE;
    })
    .map((item) => ({ item, distance: measureDistance(item.church, camera) }))
    .sort((one, other) => one.distance - other.distance)
    .map(({ item }) => item);
}

export function* projectVisits(visits: readonly Visit[]): Generator<ProjectedPoint> {
  for (const { church } of visits)
    yield { x: projectLon(church.lon), y: projectLat(church.lat), id: church.id };
}

/** Nombre d'églises dans le cadre, vues de loin. */
export function countInView(points: readonly Float64Array[], camera: Camera, size: MapSize): number {
  const map = describeScale(camera, size);
  let count = 0;
  for (const list of points) {
    for (let index = 0; index < list.length; index += 2) {
      const { x, y } = placePoint(map, { lat: list[index] ?? NaN, lon: list[index + 1] ?? NaN });
      if (x > 0 && x < size.width && y > 0 && y < size.height) count++;
    }
  }
  return count;
}
