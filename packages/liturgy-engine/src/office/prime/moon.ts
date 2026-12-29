// Lune du martyrologe, d'après horas/specials/specprima.pl (`_luna_table` l. 701-730, `_epact_letter` l. 732-744,
// `_luna_day` l. 746-788) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la
// licence : THIRD_PARTY_LICENSES.md.
/**
 * Jour de la lune qu'annonce le martyrologe (`docs/office.md`, section 9) : du nombre d'or et de l'épacte de l'année, une
 * lettre ; de cette lettre et du jour de l'année, le rang de la table imprimée. C'est la lune du calendrier, pas celle du
 * ciel.
 *
 * DO a les lettres imprimées de 1582 à 2299, puis les calcule. Ici, le calcul seul : un test le confronte aux lettres
 * imprimées, et `test:oracle` au Perl de DO.
 */
import { computeDayOfYear, isLeapYear, type CivilDate } from '../../dates/civil-date.ts';

/** Lettres de la table, dans l'ordre de ses colonnes ; « R » y tient lieu du « F » noir du livre. */
const TABLE_LETTERS = 'abcdefghiklmnpqrstuABCDERFGHMNP';

/** Lettre de chaque épacte, de 0 à 29. */
const EPACT_LETTERS = 'PabcdefghiklmnpqrstuABCDEFGHMN';

/** « F » noir : épacte 25, sous un nombre d'or de plus de 11. */
const BLACK_F = 'R';

/** Rang du « F » noir dans la table (`$letter_position`) : après lui, les colonnes ont un jour de retard. */
const BLACK_F_COLUMN = 25;

/** Deux lunaisons, l'une de 30 jours et l'autre de 29. */
const TWO_LUNATIONS = 59;

/** Jour de l'année où finit la première lunaison entamée de la table. */
const FIRST_LUNATION_END = 35;

/** Reste positif, comme `%` de Perl. */
const modulo = (value: number, divisor: number): number => ((value % divisor) + divisor) % divisor;

/** Nombre d'or, de 1 à 19. */
const computeGoldenNumber = (year: number): number => (year % 19) + 1;

/**
 * Lettre du martyrologe pour une année (`_epact_letter`) : épacte grégorienne de Lilius, avec les équations du soleil et
 * de la lune de Clavius.
 * @param year Année.
 */
export function computeMartyrologyLetter(year: number): string {
  const goldenNumber = computeGoldenNumber(year);
  const century = Math.floor(year / 100) + 1;
  const solarEquation = Math.floor((3 * century) / 4);
  const lunarEquation = Math.floor((8 * century + 5) / 25);
  const epact = modulo(11 * (goldenNumber - 1) - solarEquation + lunarEquation + 8, 30);
  if (epact === 25 && goldenNumber > 11) return BLACK_F;
  return EPACT_LETTERS.charAt(epact);
}

/** Longueur de la lunaison en cours, au jour de la table. */
function findLunationLength(dayOfYear: number): 29 | 30 {
  if (dayOfYear <= FIRST_LUNATION_END) return 30;
  const dayOfTwoLunations = modulo(dayOfYear - FIRST_LUNATION_END, TWO_LUNATIONS) || TWO_LUNATIONS;
  return dayOfTwoLunations < 29 ? 29 : 30;
}

/** Décalage de la colonne, là où la table saute un jour de la lune (« i » de `_luna_table`). */
function findColumnShift(dayOfYear: number, column: number): number {
  const day = dayOfYear % TWO_LUNATIONS;
  const isAfterBlackF = column > BLACK_F_COLUMN;
  const isAfterFirstTwoLunations = dayOfYear >= TWO_LUNATIONS;
  if (day > FIRST_LUNATION_END) return isAfterBlackF ? -3 : -1;
  let shift = 0;
  if (isAfterBlackF) shift -= 1;
  if (column === BLACK_F_COLUMN && day === FIRST_LUNATION_END) shift += 1;
  if (isAfterFirstTwoLunations && isAfterBlackF && day < 5) shift -= 1;
  if (isAfterFirstTwoLunations && column === BLACK_F_COLUMN + 1 && day === 5) shift -= 1;
  return shift;
}

/**
 * Jour de la lune d'après la table d'une année commune (`_luna_table`).
 * @param dayOfYear Jour de l'année commune, de 1 à 365.
 * @param letter Lettre de l'année.
 */
function readMoonTable(dayOfYear: number, letter: string): number {
  const column = TABLE_LETTERS.indexOf(letter) + 1;
  const position = column + findColumnShift(dayOfYear, column) - 1 + (dayOfYear % TWO_LUNATIONS);
  return modulo(position, findLunationLength(dayOfYear)) + 1;
}

/**
 * Jour de l'année commune que la table lit : les 24 et 25 février d'une année bissextile ont la même lune, et chaque jour
 * ensuite celle de la veille.
 */
function findTableDay(date: CivilDate): number {
  const dayOfYear = computeDayOfYear(date);
  const isAfterLeapDay = date.month > 2 || (date.month === 2 && date.day > 24);
  return isLeapYear(date.year) && isAfterLeapDay ? dayOfYear - 1 : dayOfYear;
}

/**
 * Jour de la lune, de 1 à 30, d'une date (`_luna_day`). En janvier d'une année de nombre d'or 1, la lunaison commencée
 * en décembre compte un jour de moins.
 * @param date Date civile annoncée.
 */
export function computeMoonDay(date: CivilDate): number {
  const letter = computeMartyrologyLetter(date.year);
  const moonDay = readMoonTable(findTableDay(date), letter);
  const isFirstLunation = date.month === 1 && date.day + readMoonTable(1, letter) < 32;
  const isShortened = computeGoldenNumber(date.year) === 1 && letter !== 'P' && isFirstLunation;
  return isShortened ? moonDay - 1 : moonDay;
}
