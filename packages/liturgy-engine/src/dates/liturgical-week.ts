// Semaines liturgiques, d'après Date.pm (`getweek`) et horascommon.pl (`occurrence`, nom du jour) de
// Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Nom de la semaine liturgique d'un jour, et clé du temporal (ADR 0008, sections 5.1 et 8.3 ;
 * `docs/calendrier.md`, « Semaines : noms de DO »). Lignes relues le 10 décembre 2026 dans la copie
 * (commit `12159e71…`). Seul le jour même est porté : le paramètre « lendemain » de `getweek`
 * (`$tomorrow`, Vêpres et Complies) relève de la concurrence, en phase 5.
 */
import type { TextDomain } from '@vigilia/content-schema';
import {
  assertSupportedCivilDate,
  computeDayOfWeek,
  computeDayOfYear,
  type CivilDate,
} from './civil-date.ts';
import { computeEasterDate, computeFirstAdventSunday } from './computus.ts';

/**
 * Nom d'une semaine liturgique, au format de DO : `Adv1`, `Nat25`, `Nat01`, `Epi3`, `Quadp2`, `Quad6`,
 * `Pasc0`, `Pent19`, `Pent24`, `Epi4` (dimanche reporté, office) ou `PentEpi4` (le même à la messe).
 */
export type LiturgicalWeek = string;

/** Repères d'une année, en jours de l'année (Perl `$advent1`, `$christmas`, `$ordtime`, `$easter`). */
type YearMarks = { advent: number; christmas: number; firstSundayAfterEpiphany: number; easter: number };

function computeYearMarks(year: number): YearMarks {
  const epiphanyDayOfWeek = computeDayOfWeek({ year, month: 1, day: 6 });
  return {
    advent: computeDayOfYear(computeFirstAdventSunday(year)),
    christmas: computeDayOfYear({ year, month: 12, day: 25 }),
    firstSundayAfterEpiphany: 6 + 7 - epiphanyDayOfWeek,
    easter: computeDayOfYear(computeEasterDate(year)),
  };
}

function formatTwoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Semaines après la Pentecôte (`Date` l. 67-77 ; CR n. 18, à vérifier) : `Pent01` à `Pent22`, puis
 * `Pent24` à moins de deux semaines de l'Avent, `Pent23`, ou un dimanche après l'Épiphanie reporté.
 */
function describeWeekAfterPentecost(dayOfYear: number, marks: YearMarks, domain: TextDomain): LiturgicalWeek {
  const week = Math.floor((dayOfYear - (marks.easter + 49)) / 7);
  if (week < 23) return `Pent${formatTwoDigits(week)}`;
  const weeksBeforeAdvent = Math.floor((marks.advent - dayOfYear + 6) / 7);
  if (weeksBeforeAdvent < 2) return 'Pent24';
  if (week === 23) return 'Pent23';
  return `${domain === 'missa' ? 'PentEpi' : 'Epi'}${8 - weeksBeforeAdvent}`;
}

/** Du dimanche après l'Épiphanie à la Pentecôte (`Date` l. 48-66). */
function describeWeekFromEpiphany(dayOfYear: number, marks: YearMarks): LiturgicalWeek | null {
  const { easter } = marks;
  if (dayOfYear < easter - 63) {
    return `Epi${Math.floor((dayOfYear - marks.firstSundayAfterEpiphany) / 7) + 1}`;
  }
  if (dayOfYear < easter - 56) return 'Quadp1';
  if (dayOfYear < easter - 49) return 'Quadp2';
  if (dayOfYear < easter - 42) return 'Quadp3';
  if (dayOfYear < easter) return `Quad${1 + Math.floor((dayOfYear - (easter - 42)) / 7)}`;
  if (dayOfYear < easter + 56) return `Pasc${Math.floor((dayOfYear - easter) / 7)}`;
  return null;
}

/**
 * Nom de la semaine liturgique d'un jour (`getweek`, `Date` l. 18-78, sans « lendemain »). Avent
 * (`Adv1` à `Adv4`, CR n. 20), Noël (`Nat25` à `Nat31`, puis `Nat01` à `Nat12` en janvier, avant le
 * dimanche qui suit le 6), `Epi<n>`, `Quadp1` à `Quadp3`, `Quad1` à `Quad6`, `Pasc0` à `Pasc7`, puis
 * les semaines après la Pentecôte. À la messe, un dimanche après l'Épiphanie reporté s'appelle
 * `PentEpi<n>` (`$missa`), à l'office `Epi<n>`.
 * @param date Date acceptée (1583 à 4099).
 * @param domain `horas` (office) ou `missa` (messe).
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeLiturgicalWeek(date: CivilDate, domain: TextDomain): LiturgicalWeek {
  assertSupportedCivilDate(date);
  const dayOfYear = computeDayOfYear(date);
  const marks = computeYearMarks(date.year);
  if (dayOfYear >= marks.advent) {
    // Avant Noël, `$month == 11 || $day < 25` (l. 37) est toujours vrai pour le jour même.
    if (dayOfYear < marks.christmas) return `Adv${1 + Math.floor((dayOfYear - marks.advent) / 7)}`;
    return `Nat${date.day}`;
  }
  if (date.month === 1 && dayOfYear < marks.firstSundayAfterEpiphany) {
    return `Nat${formatTwoDigits(date.day)}`;
  }
  return describeWeekFromEpiphany(dayOfYear, marks) ?? describeWeekAfterPentecost(dayOfYear, marks, domain);
}

/**
 * Nom du jour (`$dayname[0]` après `occurrence`) : celui de `getweek`, sauf en janvier avant le 14,
 * où un nom qui n'est pas `Epi…` devient `Nat<jour>`, sans zéro (`hc` l. 906 ; DO reçoit la date sans
 * zéros, `gettoday`, `hc` l. 1657-1665). Le fichier du temporal garde le nom de `getweek`
 * (`Tempora/Nat02`), et `occurrence` le voit avant la l. 906.
 * @param date Date acceptée.
 * @param domain `horas` ou `missa`.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeWeekNameAfterOccurrence(date: CivilDate, domain: TextDomain): LiturgicalWeek {
  const week = computeLiturgicalWeek(date, domain);
  if (date.month === 1 && date.day < 14 && !/Epi/i.test(week)) return `Nat${date.day}`;
  return week;
}

/**
 * Semaine et jour, à la façon de `$tday` (`hc` l. 141) : le nom seul s'il contient `Nat`, sinon
 * `<nom>-<jour de la semaine>`.
 * @param week Nom de la semaine.
 * @param dayOfWeek Jour de la semaine (0 = dimanche).
 */
export function describeWeekDay(week: LiturgicalWeek, dayOfWeek: number): string {
  return /Nat/i.test(week) ? week : `${week}-${dayOfWeek}`;
}

/**
 * Clé du temporal d'un jour (clé `temporal` de la comparaison, ADR 0008, section 8.3) : nom du jour
 * après `occurrence`, et jour de la semaine (`Pent19-3`, `Nat2`, `PentEpi4-0`).
 * @param date Date acceptée.
 * @param domain `horas` ou `missa`.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeTemporalKey(date: CivilDate, domain: TextDomain): string {
  return describeWeekDay(computeWeekNameAfterOccurrence(date, domain), computeDayOfWeek(date));
}
