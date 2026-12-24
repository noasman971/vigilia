/** Choix d'une messe parmi celles d'un jour. */

/** Messes d'un jour : un plan du moteur, ou le jour tel que les écrans le montrent. */
export type DayMasses<Mass> = { readonly masses: readonly Mass[]; readonly shownMassNumber: number | null };

/** Messe montrée d'abord ; la première si le moteur laisse le choix. */
export function findShownMass<Mass extends { readonly massNumber: number }>(
  day: DayMasses<Mass>,
): Mass | null {
  const shown = day.masses.find(({ massNumber }) => massNumber === day.shownMassNumber);
  return shown ?? day.masses[0] ?? null;
}
