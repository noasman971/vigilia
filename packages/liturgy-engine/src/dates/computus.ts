// Avent et lettre dominicale, d'après Date.pm (`getadvent`) et Directorium.pm (`load_transfers`) de
// Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md. La date de Pâques n'en vient pas : voir `computeEasterDate`.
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
  /** Lettre du 1er janvier au jour ajouté (24 février réel, clé `02-29`) inclus. */
  readonly beforeLeapDay: DominicalLetter;
  /** Lettre à partir de S. Matthias (25 février réel, clé `02-24`) : celle des fêtes mobiles. */
  readonly afterLeapDay: DominicalLetter;
};

/** Lettres dans l'ordre (Perl `@letters`, `Dir` l. 146). */
const DOMINICAL_LETTERS: readonly DominicalLetter[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

/**
 * Date de Pâques, par l'algorithme « anonyme » grégorien (publié en 1876 dans *Nature*, repris par
 * Butcher, Jones et Meeus), écrit pour Vigilia. Il ne reprend pas `geteaster` de DO (`Date`
 * l. 90-105), que DO dit tiré du module CPAN Date::Easter 1.22, de licence non vérifiée. Les deux
 * donnent les mêmes dates de 1583 à 4099 (vérifié le 10 décembre 2026 ; `docs/fidelite.md`).
 * Règle et comput : YP, p. LX-LXI et LIV-LIX (à vérifier) ; aucun numéro du Code relevé. Tous les
 * opérandes sont positifs sur le domaine.
 * @param year Année, de 1583 à 4099.
 * @throws RangeError si l'année est hors du domaine.
 */
export function computeEasterDate(year: number): CivilDate {
  assertSupportedYear(year);
  // Rang dans le cycle lunaire de 19 ans ; siècle et année du siècle.
  const cycleIndex = year % 19;
  const century = Math.floor(year / 100);
  const yearInCentury = year % 100;
  // Corrections solaire (siècles non bissextiles) et lunaire du calendrier grégorien.
  const solarCorrection = Math.floor(century / 4);
  const lunarCorrection = Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3);
  // Jours du 21 mars à la pleine lune pascale.
  const fullMoonOffset = (19 * cycleIndex + century - solarCorrection - lunarCorrection + 15) % 30;
  // Jours du lendemain de cette pleine lune au dimanche qui suit (0 à 6).
  const sundayOffset =
    (32 + 2 * (century % 4) + 2 * Math.floor(yearInCentury / 4) - fullMoonOffset - (yearInCentury % 4)) % 7;
  // Épactes 24 et 25 (exceptions du comput grégorien) : Pâques recule d'une semaine.
  const exception = Math.floor((cycleIndex + 11 * fullMoonOffset + 22 * sundayOffset) / 451);
  const daysFromMarch = fullMoonOffset + sundayOffset - 7 * exception + 114;
  return { year, month: Math.floor(daysFromMarch / 31), day: (daysFromMarch % 31) + 1 };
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
 * `(MMJJ − 319 + (avril ? 1 : 0)) mod 7` ; c'est la seconde. En année bissextile, du 1er janvier au
 * 24 février réel (clés jusqu'à `02-23`, et `02-29`), DO lit la table de la lettre suivante
 * (`$letters[$letter - 6]`, filtre de `load_transfer_file`, `Dir` l. 61-67) ; à partir de
 * S. Matthias (25 février réel, clé `02-24`), celle de la seconde. Elles servent au choix des règles
 * de transfert (lot P09).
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
