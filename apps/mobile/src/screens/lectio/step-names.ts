import { SPACE, TARGET } from '../../theme/tokens.ts';

/** Largeur moyenne d'une lettre grasse, en part du corps. */
const LETTER_EM = 0.62;
const MARGINS = SPACE[2] + SPACE[4];
/** Plus petit, un nom ne se lit plus. */
const SMALLEST = 11;

export interface StepNamesLayout {
  /** Corps des noms. */
  readonly size: number;
  /** La flèche du retour est au-dessus des noms : à côté, ils n'auraient pas la place. */
  readonly isBelowArrow: boolean;
}

/**
 * Comment écrire les noms des temps : au corps que veut le lecteur, tant qu'aucun nom ne se coupe. Un nom court garde la
 * largeur d'une touche, et ce qu'il prend ainsi manque aux noms longs.
 */
export function layStepNames(names: readonly string[], width: number, wanted: number): StepNamesLayout {
  const place = width - MARGINS - (names.length - 1) * SPACE[1];
  const beside = fit(names, place - TARGET.normal - SPACE[1], wanted);
  if (beside >= Math.min(wanted, SMALLEST)) return { size: beside, isBelowArrow: false };
  return { size: fit(names, place, wanted), isBelowArrow: true };
}

function fit(names: readonly string[], place: number, wanted: number): number {
  let size = wanted;
  // Plus le corps baisse, plus de noms tiennent dans leur touche : une passe par nom suffit.
  for (let pass = 0; pass < names.length; pass += 1) {
    const long = names.filter((name) => name.length * LETTER_EM * size > TARGET.normal);
    const rest = place - (names.length - long.length) * TARGET.normal;
    if (rest < 0) return 0;
    if (long.length === 0) return size;
    const fitting = rest / (long.join('').length * LETTER_EM);
    if (fitting >= size) return size;
    size = fitting;
  }
  return size;
}
