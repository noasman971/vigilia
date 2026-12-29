/** Numéros des psaumes : ceux de la Vulgate (Vulgate, Fillion, Tours) et ceux de l'hébreu (Crampon). Pur. */
import type { Bible } from './library-types.ts';

export type PsalmNumbering = Bible['psalmNumbering'];

/** Vulgate 9 = hébreu 9 et 10 ; 113 = 114 et 115 ; 114 et 115 = 116 ; 146 et 147 = 147. Entre eux, un d'écart. */
function toHebrew(psalm: number): number {
  if (psalm <= 9 || psalm >= 148) return psalm;
  if (psalm === 114 || psalm === 115) return 116;
  if (psalm === 146 || psalm === 147) return 147;
  return psalm + 1;
}

function toVulgate(psalm: number): number {
  if (psalm <= 9 || psalm >= 148) return psalm;
  if (psalm === 114 || psalm === 115) return 113;
  if (psalm === 116) return 114;
  if (psalm === 147) return 146;
  return psalm - 1;
}

/**
 * Numéro du même psaume dans l'autre numérotation.
 *
 * Quand deux psaumes correspondent, le premier est choisi : Vulgate 9 donne l'hébreu 9 (et non 10), 113 donne
 * 114 (et non 115) ; hébreu 116 donne la Vulgate 114 (et non 115), 147 donne 146 (et non 147). L'aller-retour ne
 * rend donc pas toujours le même numéro : Vulgate 115 donne 116, qui rend 114. Garder le numéro de départ plutôt
 * que de le recalculer.
 */
export function convertPsalmNumber(psalm: number, from: PsalmNumbering, to: PsalmNumbering): number {
  if (from === to) return psalm;
  return to === 'hebrew' ? toHebrew(psalm) : toVulgate(psalm);
}
