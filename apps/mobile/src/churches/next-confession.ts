/** Églises que l'app propose près d'un lieu : la plus proche, et la plus proche où l'on confesse bientôt. Pur. */
import type { ChurchDirectory } from './church-directory.ts';
import { measureDistance } from './church-geometry.ts';
import { EARLIEST, isOld } from './church-times.ts';
import type { Church, Place } from './church-types.ts';
import { createClock, findComing, type Coming } from './coming-confession.ts';

/** Tours de plus en plus larges, en km : le premier suffit presque toujours, et les autres ne s'ouvrent pas. */
const REACHES = [6, 20, 60] as const;
/** Au-delà d'une semaine, on n'y confesse plus « bientôt ». */
export const SOON = 7;
/**
 * La plus proche l'emporte, sauf si l'on n'y confesse pas bientôt : passé une semaine, chaque jour d'attente compte comme un
 * kilomètre, et un horaire ancien comme cinq.
 */
const WEIGHT = { day: 1, old: 5 } as const;

export type NearbyChurch = { readonly church: Church; readonly distance: number };
export type NextConfession = NearbyChurch & Coming;

/** Églises plus près que `reach`, de la plus proche à la plus loin. */
const listNearby = (
  directory: ChurchDirectory,
  place: Place,
  onlyTraditional: boolean,
  reach: number,
): NearbyChurch[] =>
  directory
    .loadAround(place, reach)
    .filter((church) => church.isTraditional || !onlyTraditional)
    .map((church) => ({ church, distance: measureDistance(church, place) }))
    .filter(({ distance }) => distance < reach)
    .sort((one, other) => one.distance - other.distance);

/** L'église la plus proche où l'on confesse bientôt. */
export function findNextConfession(
  directory: ChurchDirectory,
  place: Place,
  onlyTraditional: boolean,
  now: Date,
): NextConfession | null {
  const clock = createClock(now);
  let best: { readonly next: NextConfession; readonly cost: number } | null = null;
  for (const reach of REACHES) {
    for (const { church, distance } of listNearby(directory, place, onlyTraditional, reach)) {
      if (best !== null && distance >= best.cost) break;
      const coming = findComing(directory, church, clock, ([, start]) => start >= EARLIEST);
      if (coming === null) continue;
      const wait = Math.max(0, coming.slot[0] - SOON) * WEIGHT.day;
      const age = isOld(coming.church, coming.now.date) ? WEIGHT.old : 0;
      const cost = distance + wait + age;
      if (best === null || cost < best.cost) best = { next: { ...coming, distance }, cost };
    }
    // Plus loin, chaque église coûte au moins ce tour.
    if (best !== null && best.cost <= reach) break;
  }
  return best?.next ?? null;
}

/** La plus proche, même sans heure connue. */
export function findNearestChurch(
  directory: ChurchDirectory,
  place: Place,
  onlyTraditional: boolean,
): NearbyChurch | null {
  for (const reach of REACHES) {
    const [nearest] = listNearby(directory, place, onlyTraditional, reach);
    if (nearest !== undefined) return nearest;
  }
  return null;
}
