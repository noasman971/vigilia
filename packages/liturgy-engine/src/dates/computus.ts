// Pâques, Avent et lettre dominicale, d'après Date.pm (`geteaster`, `getadvent`) et Directorium.pm
// (`load_transfers`) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis
// complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Comput : date de Pâques, Ier dimanche de l'Avent, lettres dominicales (ADR 0008, section 5.1 ;
 * `docs/calendrier.md`, « Date de Pâques » et « Lettre dominicale »). Lignes relues le 10 décembre
 * 2026 dans la copie (commit `12159e71…`).
 */
import {
  assertSupportedYear,
  computeDayOfWeek,
  computeDayOfYear,
  convertDayOfYearToDate,
  isLeapYear,
  type CivilDate,
} from './civil-date.ts';

/** Lettre dominicale, de A à G (les tables de DO s'appellent `a.txt` à `g.txt`). */
export type DominicalLetter = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

/** Lettres dominicales d'une année : égales en année commune, la seconde recule d'un rang sinon. */
export type DominicalLetters = {
  /** Lettre de janvier et février, jusqu'au jour ajouté (clé `02-29`) inclus. */
  readonly beforeLeapDay: DominicalLetter;
  /** Lettre d'après le jour ajouté : celle des fêtes mobiles. */
  readonly afterLeapDay: DominicalLetter;
};

/** Lettres dans l'ordre (Perl `@letters`, `Dir` l. 146). */
const DOMINICAL_LETTERS: readonly DominicalLetter[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

/** Partie entière tronquée vers zéro, comme `int` de Perl. */
function truncateDivision(dividend: number, divisor: number): number {
  return Math.trunc(dividend / divisor);
}

/**
 * Date de Pâques (`geteaster`, `Date` l. 90-105, formule du module CPAN Date::Easter 1.22). Les
 * opérandes des restes sont positifs sur tout le domaine : `%` de JavaScript y vaut celui de Perl.
 * Règle et comput : YP, p. LX-LXI et LIV-LIX (à vérifier) ; aucun numéro du Code relevé.
 * @param year Année, de 1583 à 4099.
 * @throws RangeError si l'année est hors du domaine.
 */
export function computeEasterDate(year: number): CivilDate {
  assertSupportedYear(year);
  // Noms de DO entre parenthèses. Rang dans le cycle de 19 ans (G) ; siècle (C).
  const cycleIndex = year % 19;
  const century = truncateDivision(year, 100);
  // Jours du 21 mars à la pleine lune pascale (H), puis corrigés (I).
  const moonOffset =
    (century - truncateDivision(century, 4) - truncateDivision(8 * century + 13, 25) + 19 * cycleIndex + 15) %
    30;
  const correction = truncateDivision(moonOffset, 28);
  const correctedMoonOffset =
    moonOffset -
    correction *
      (1 - correction * truncateDivision(29, moonOffset + 1) * truncateDivision(21 - cycleIndex, 11));
  // Jour de la semaine de cette pleine lune (J), puis écart de Pâques au 28 mars (L).
  const moonWeekday =
    (year + truncateDivision(year, 4) + correctedMoonOffset + 2 - century + truncateDivision(century, 4)) % 7;
  const sundayOffset = correctedMoonOffset - moonWeekday;
  const month = 3 + truncateDivision(sundayOffset + 40, 44);
  const day = sundayOffset + 28 - 31 * truncateDivision(month, 4);
  return { year, month, day };
}

/**
 * Ier dimanche de l'Avent (`getadvent`, `Date` l. 80-88) : Noël moins son jour de la semaine
 * (dimanche compté 7) moins 21. C'est le dimanche du 30 novembre ou le plus proche (CR n. 20, à
 * vérifier), du 27 novembre au 3 décembre.
 * @param year Année, de 1583 à 4099.
 * @throws RangeError si l'année est hors du domaine.
 */
export function computeFirstAdventSunday(year: number): CivilDate {
  const christmas = { year, month: 12, day: 25 };
  const christmasDayOfWeek = computeDayOfWeek(christmas) || 7;
  return convertDayOfYearToDate(year, computeDayOfYear(christmas) - christmasDayOfWeek - 21);
}

/**
 * Lettres dominicales d'une année (`load_transfers`, `Dir` l. 140-161). DO tire la lettre de Pâques :
 * `(MMJJ − 319 + (avril ? 1 : 0)) mod 7` ; c'est celle d'après le jour ajouté. En année bissextile,
 * janvier et février se lisent avec la lettre suivante (`$letters[$letter - 6]`). Elles servent au
 * choix des règles de transfert (lot P09).
 * @param year Année, de 1583 à 4099.
 * @throws RangeError si l'année est hors du domaine.
 */
export function computeDominicalLetters(year: number): DominicalLetters {
  const easter = computeEasterDate(year);
  const monthDay = easter.month * 100 + easter.day;
  const index = (monthDay - 319 + (easter.month === 4 ? 1 : 0)) % 7;
  const afterLeapDay = DOMINICAL_LETTERS[index]!;
  const beforeLeapDay = isLeapYear(year) ? DOMINICAL_LETTERS[(index + 1) % 7]! : afterLeapDay;
  return { beforeLeapDay, afterLeapDay };
}
