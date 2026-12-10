// Jour civil, d'après Date.pm de Divinum Officium (`leapyear`, `day_of_week`, `date_to_ydays`,
// `ydays_to_date`) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Jour civil grégorien, sans heure ni fuseau (ADR 0008, sections 3.5 et 5.1).
 *
 * Le moteur n'emploie jamais `Date` : un `Date` dépend du fuseau de l'appareil. Les calculs se font
 * en nombres entiers, comme ceux de `Date.pm` (lignes relues le 10 décembre 2026 dans la copie, commit
 * `12159e71…`). Domaine accepté : 1583 à 4099 ; une date hors du domaine ou qui n'existe pas est
 * refusée (`RangeError`).
 */

/** Jour civil, sans heure ni fuseau. */
export type CivilDate = { readonly year: number; readonly month: number; readonly day: number };

/** Jour de la semaine : 0 = dimanche … 6 = samedi, comme Divinum Officium. */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Première année acceptée : la première année grégorienne entière (ADR 0008, section 5.1). */
export const FIRST_SUPPORTED_YEAR = 1583;

/** Dernière année acceptée (ADR 0008, section 5.1). */
export const LAST_SUPPORTED_YEAR = 4099;

/** Jours écoulés avant le 1er de chaque mois, en année commune (Perl `@MONTHSUP`, `Date` l. 166). */
const DAYS_BEFORE_MONTH = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334] as const;

/** Longueur des mois en année commune. */
const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

/** Forme lue : « AAAA-MM-JJ ». */
const CIVIL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Année bissextile selon la règle grégorienne (`leapyear`, `Date` l. 107-120) : divisible par 4,
 * sauf les siècles qui ne sont pas divisibles par 400.
 * @param year Année.
 */
export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/**
 * Nombre de jours d'un mois.
 * @param year Année.
 * @param month Mois, de 1 à 12.
 */
export function countDaysInMonth(year: number, month: number): number {
  const length = MONTH_LENGTHS[month - 1];
  if (length === undefined) throw new RangeError(`Mois inconnu : ${month}.`);
  return month === 2 && isLeapYear(year) ? length + 1 : length;
}

/**
 * Nombre de jours d'une année.
 * @param year Année.
 */
export function countDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

/**
 * Vrai si la date existe et que son année est dans le domaine accepté (1583 à 4099).
 * @param date Date à contrôler.
 */
export function isSupportedCivilDate(date: CivilDate): boolean {
  const { year, month, day } = date;
  if (![year, month, day].every(Number.isInteger)) return false;
  if (year < FIRST_SUPPORTED_YEAR || year > LAST_SUPPORTED_YEAR) return false;
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= countDaysInMonth(year, month);
}

/**
 * Refuse une date qui n'existe pas ou hors du domaine.
 * @param date Date à contrôler.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function assertSupportedCivilDate(date: CivilDate): void {
  if (!isSupportedCivilDate(date)) {
    throw new RangeError(
      `Date non acceptée : ${date.year}-${date.month}-${date.day} (date grégorienne de ` +
        `${FIRST_SUPPORTED_YEAR} à ${LAST_SUPPORTED_YEAR} attendue).`,
    );
  }
}

/**
 * Refuse une année hors du domaine.
 * @param year Année.
 * @throws RangeError si l'année n'est pas de 1583 à 4099.
 */
export function assertSupportedYear(year: number): void {
  assertSupportedCivilDate({ year, month: 1, day: 1 });
}

/**
 * Date contrôlée.
 * @param year Année, de 1583 à 4099.
 * @param month Mois, de 1 à 12.
 * @param day Jour du mois.
 * @throws RangeError si la date n'existe pas ou est hors du domaine.
 */
export function createCivilDate(year: number, month: number, day: number): CivilDate {
  const date = { year, month, day };
  assertSupportedCivilDate(date);
  return date;
}

/**
 * Lit une date « AAAA-MM-JJ ».
 * @param text Date écrite, par exemple « 2026-09-23 ».
 * @throws RangeError si la forme est autre, si la date n'existe pas ou est hors du domaine.
 */
export function parseCivilDate(text: string): CivilDate {
  const match = CIVIL_DATE_PATTERN.exec(text);
  if (match === null) throw new RangeError(`Date illisible : « ${text} » (AAAA-MM-JJ attendu).`);
  return createCivilDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

/**
 * Écrit une date « AAAA-MM-JJ ».
 * @param date Date.
 */
export function formatCivilDate(date: CivilDate): string {
  const pad = (value: number, width: number) => String(value).padStart(width, '0');
  return `${pad(date.year, 4)}-${pad(date.month, 2)}-${pad(date.day, 2)}`;
}

/** Jour de l'année d'une date déjà contrôlée (`date_to_ydays`, `Date` l. 166-173). */
function countDayOfYear(date: CivilDate): number {
  const daysBefore = DAYS_BEFORE_MONTH[date.month - 1] ?? 0;
  return daysBefore + date.day + (date.month > 2 && isLeapYear(date.year) ? 1 : 0);
}

/**
 * Jour de l'année, de 1 à 366 (`date_to_ydays`, `Date` l. 166-173).
 * @param date Date acceptée.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeDayOfYear(date: CivilDate): number {
  assertSupportedCivilDate(date);
  return countDayOfYear(date);
}

/**
 * Date d'un jour de l'année (`ydays_to_date`, `Date` l. 148-165). Contrairement à DO, un jour hors
 * de l'année est refusé.
 * @param year Année, de 1583 à 4099.
 * @param dayOfYear Jour de l'année, de 1 à 365 (366 en année bissextile).
 * @throws RangeError si le jour n'est pas dans l'année.
 */
export function convertDayOfYearToDate(year: number, dayOfYear: number): CivilDate {
  if (!Number.isInteger(dayOfYear) || dayOfYear < 1 || dayOfYear > countDaysInYear(year)) {
    throw new RangeError(`Jour ${dayOfYear} hors de l'année ${year}.`);
  }
  let month = 1;
  let day = dayOfYear;
  while (day > countDaysInMonth(year, month)) {
    day -= countDaysInMonth(year, month);
    month++;
  }
  return createCivilDate(year, month, day);
}

/**
 * Jour de la semaine (`day_of_week`, `Date` l. 122-146) : 0 = dimanche … 6 = samedi.
 * @param date Date acceptée.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeDayOfWeek(date: CivilDate): DayOfWeek {
  assertSupportedCivilDate(date);
  const previous = date.year - 1;
  const days =
    date.year * 365 +
    Math.trunc(previous / 4) -
    Math.trunc(previous / 100) +
    Math.trunc(previous / 400) -
    1 +
    countDayOfYear(date);
  return (days % 7) as DayOfWeek;
}
