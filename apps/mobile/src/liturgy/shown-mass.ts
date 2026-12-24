/** Choix d'une messe parmi celles d'un jour. */
import type { DayView, MassSummary } from './day-view.ts';

/** Messe montrée d'abord ; la première si le moteur laisse le choix. */
export function findShownMass(day: Pick<DayView, 'masses' | 'shownMassNumber'>): MassSummary | null {
  const shown = day.masses.find(({ massNumber }) => massNumber === day.shownMassNumber);
  return shown ?? day.masses[0] ?? null;
}
