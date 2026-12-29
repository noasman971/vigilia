/** Prochaine confession d'une église, dans sa fiche ou dans celle d'un autre relevé. Pur. */
import type { ChurchDirectory } from './church-directory.ts';
import { findComingSlot, readLocalTime, type LocalTime } from './church-times.ts';
import type { Church, Slot } from './church-types.ts';

export type Coming = {
  /** La fiche qui donne cette heure. */
  readonly church: Church;
  readonly slot: Slot;
  /** L'heure qu'il est là-bas. */
  readonly now: LocalTime;
};

/** L'heure de chaque lieu ; la calculer coûte, et les églises d'une carte ont presque toutes le même fuseau. */
export function createClock(now: Date): (timeZone: string) => LocalTime {
  const known = new Map<string, LocalTime>();
  return (timeZone) => {
    const time = known.get(timeZone) ?? readLocalTime(timeZone, now);
    known.set(timeZone, time);
    return time;
  };
}

/**
 * Une église a une fiche par relevé. Quand la première n'a plus d'heure à venir (relevé épuisé), une autre peut en avoir une :
 * elle ne doit pas rester cachée derrière.
 */
export function findComing(
  directory: ChurchDirectory,
  church: Church,
  clock: (timeZone: string) => LocalTime,
  accepts: (slot: Slot, now: LocalTime) => boolean = () => true,
): Coming | null {
  for (const own of [church, ...directory.findOthers(church.id)]) {
    const now = clock(own.timeZone);
    const slot = findComingSlot(own, now, directory.releaseDate, (coming) => accepts(coming, now));
    if (slot !== undefined) return { church: own, slot, now };
  }
  return null;
}
