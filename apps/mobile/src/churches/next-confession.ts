/** Prochaine confession près d'un lieu. Pur. */
import type { ChurchDirectory } from './church-directory.ts';
import { measureDistance } from './church-geometry.ts';
import { EARLIEST, isOld, listComingSlots, readLocalTime, type LocalTime } from './church-times.ts';
import type { Church, Place, Slot } from './church-types.ts';

/** Au plus loin, en km. */
const REACH = 60;
/** Poids d'un kilomètre, et d'un horaire ancien, en heures d'attente. */
const WEIGHT = { kilometre: 0.4, old: 72 } as const;

export type NextConfession = {
  readonly church: Church;
  readonly slot: Slot;
  readonly distance: number;
  readonly now: LocalTime;
};

/** La meilleure : bientôt, tout près, et d'un horaire vérifié. */
export function findNextConfession(
  directory: ChurchDirectory,
  place: Place,
  onlyTraditional: boolean,
  now: Date,
): NextConfession | null {
  let best: (NextConfession & { readonly cost: number }) | null = null;
  for (const church of directory.loadAround(place, REACH)) {
    if (onlyTraditional && !church.isTraditional) continue;
    const distance = measureDistance(church, place);
    if (distance >= REACH) continue;
    const local = readLocalTime(church.timeZone, now);
    const slot = listComingSlots(church, local, directory.releaseDate).find(([, start]) => start >= EARLIEST);
    if (slot === undefined) continue;
    const age = isOld(church, local.date) ? WEIGHT.old : 0;
    const cost = slot[0] * 24 + slot[1] / 60 + distance * WEIGHT.kilometre + age;
    if (best === null || cost < best.cost) best = { church, slot, distance, now: local, cost };
  }
  return best;
}
