/**
 * Mois du calendrier, en dates civiles. Un mois s'écrit « 2026-12 », comme le début d'une date : il se
 * compare, sert de clé et se lit sans rien calculer.
 */
import {
  computeDayOfWeek,
  countDaysInMonth,
  FIRST_SUPPORTED_YEAR,
  LAST_SUPPORTED_YEAR,
  parseCivilDate,
} from '@vigilia/liturgy-engine';
import { capitalize, MONTH_NAMES } from '../../ui/liturgical-words.ts';

const MONTHS_IN_YEAR = 12;
const DAYS_IN_WEEK = 7;

const writeTwoDigits = (value: number): string => String(value).padStart(2, '0');

const writeMonth = (year: number, month: number): string =>
  `${String(year).padStart(4, '0')}-${writeTwoDigits(month)}`;

/** Mois d'une date : « 2026-12-23 » donne « 2026-12 ». */
export function readMonthOf(date: string): string {
  return date.slice(0, 7);
}

/** Année d'un mois ou d'une date. */
export function readYearOf(monthOrDate: string): number {
  return Number(monthOrDate.slice(0, 4));
}

/** Rang du mois dans l'année, de 1 à 12. */
export function readMonthNumber(month: string): number {
  return Number(month.slice(5, 7));
}

/** Mois de rang donné dans l'année d'un autre : la vue « Année » ouvre ainsi ses douze mois. */
export function selectMonthOfYear(month: string, monthNumber: number): string {
  return writeMonth(readYearOf(month), monthNumber);
}

/**
 * Mois à `count` mois de celui-ci.
 * @returns `null` hors des années que le moteur calcule (1583 à 4099) : la flèche s'éteint.
 */
export function addMonths(month: string, count: number): string | null {
  const rank = readYearOf(month) * MONTHS_IN_YEAR + readMonthNumber(month) - 1 + count;
  const year = Math.floor(rank / MONTHS_IN_YEAR);
  if (year < FIRST_SUPPORTED_YEAR || year > LAST_SUPPORTED_YEAR) return null;
  return writeMonth(year, rank - year * MONTHS_IN_YEAR + 1);
}

/** « Décembre ». */
export function formatMonthName(month: string): string {
  return capitalize(MONTH_NAMES[readMonthNumber(month) - 1] ?? '');
}

/** « Décembre 2026 ». */
export function formatMonth(month: string): string {
  return `${formatMonthName(month)} ${readYearOf(month)}`;
}

/** Dates du mois, dans l'ordre. */
export function listMonthDates(month: string): readonly string[] {
  const count = countDaysInMonth(readYearOf(month), readMonthNumber(month));
  return Array.from({ length: count }, (_, index) => `${month}-${writeTwoDigits(index + 1)}`);
}

/** Semaines du mois, lundi en tête ; `null` pour une case vide, avant le 1er ou après le dernier jour. */
export function listMonthWeeks(month: string): readonly (readonly (string | null)[])[] {
  const dates = listMonthDates(month);
  // Le moteur compte à partir du dimanche ; la semaine du calendrier part du lundi.
  const blankCount = (computeDayOfWeek(parseCivilDate(`${month}-01`)) + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
  const weekCount = Math.ceil((blankCount + dates.length) / DAYS_IN_WEEK);
  return Array.from({ length: weekCount }, (_, week) =>
    Array.from({ length: DAYS_IN_WEEK }, (_, day) => dates[week * DAYS_IN_WEEK + day - blankCount] ?? null),
  );
}
