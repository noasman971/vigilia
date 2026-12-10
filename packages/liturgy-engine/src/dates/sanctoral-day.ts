// Clé du sanctoral, d'après Date.pm (`get_sday`) de Divinum Officium (licence MIT, Copyright (c) 2026
// Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Clé `MM-JJ` du dossier `Sancti` pour une date (ADR 0008, section 5.1 ; `docs/calendrier.md`, « Clé
 * du sanctoral »). Lignes relues le 10 décembre 2026 dans la copie (commit `12159e71…`).
 */
import { assertSupportedCivilDate, isLeapYear, type CivilDate } from './civil-date.ts';

/** Clé du jour ajouté des années bissextiles (le 24 février réel). */
export const LEAP_DAY_SANCTORAL_KEY = '02-29';

/**
 * Clé du sanctoral (`get_sday`, `Date` l. 252-271). En année bissextile, le 24 février réel prend la
 * clé `02-29` (le jour ajouté, *bis sexto kalendas*), et les 25 à 29 février les clés `02-24` à
 * `02-28` : S. Matthias (`Sancti/02-24`) tombe le 25 (CAL, février ; TAB ; à vérifier ; décision
 * `leapYearFeasts`).
 * @param date Date acceptée (1583 à 4099).
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeSanctoralKey(date: CivilDate): string {
  assertSupportedCivilDate(date);
  let { day } = date;
  if (isLeapYear(date.year) && date.month === 2) {
    if (day === 24) day = 29;
    else if (day > 24) day -= 1;
  }
  return `${String(date.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
