/** La messe dont la lectio prend l'évangile et l'oraison. Pur. */
import { findShownMass, type DayMasses } from '../../liturgy/shown-mass.ts';

/** Messe chrismale du Jeudi saint : l'évêque la célèbre le matin. */
const CHRISM_MASS = 'Tempora/Quad6-4rm1';

/** Celle que l'app montre d'abord ; le Jeudi saint, la messe du soir, celle de la Cène, et pas la messe chrismale. */
export function findLectioMass<Mass extends { readonly massNumber: number; readonly file: string | null }>({
  masses,
  shownMassNumber,
}: DayMasses<Mass>): Mass | null {
  return findShownMass({ masses: masses.filter(({ file }) => file !== CHRISM_MASS), shownMassNumber });
}
