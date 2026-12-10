// Semaines des mois d'août à novembre, d'après Date.pm (`monthday`) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Semaine du mois liturgique, d'août à novembre (ADR 0008, section 5.1 ; `docs/calendrier.md`,
 * « Temps et semaines »). Port de `monthday` (`Date` l. 192-250) pour les rubriques de 1960
 * (`$modernstyle` vrai, `SS` l. 885) et pour le jour même (le paramètre « lendemain » relève de la
 * concurrence, en phase 5). Lignes relues le 10 décembre 2026 dans la copie (commit `12159e71…`).
 *
 * `officestring` (`SS` l. 860-917, lot P09) s'en sert pour les féries d'août à novembre ; les
 * Quatre-Temps de septembre en viennent (`093-3`, `093-5`, `093-6` ; décision `septemberEmberDays`).
 */
import {
  assertSupportedCivilDate,
  computeDayOfWeek,
  computeDayOfYear,
  type CivilDate,
} from './civil-date.ts';
import { computeFirstAdventSunday } from './computus.ts';

/** Mois liturgiques comptés : août à décembre (`Date` l. 206). */
const FIRST_COUNTED_MONTH = 8;
const LAST_COUNTED_MONTH = 12;

/**
 * Jour de l'année du premier dimanche d'un mois : celui du 1er au 7 (CR n. 19, à vérifier ; en 1960,
 * `Date` l. 207-211).
 */
function findFirstSunday(year: number, month: number): number {
  const firstOfMonth = computeDayOfYear({ year, month, day: 1 });
  const dayOfWeek = computeDayOfWeek({ year, month, day: 1 });
  return dayOfWeek === 0 ? firstOfMonth : firstOfMonth - dayOfWeek + 7;
}

/** Mois liturgique d'un jour et premier dimanche de ce mois, ou `null` avant le premier d'août. */
function findLiturgicalMonth(
  date: CivilDate,
  dayOfYear: number,
): { month: number; firstSunday: number } | null {
  let found: { month: number; firstSunday: number } | null = null;
  for (let month = FIRST_COUNTED_MONTH; month <= LAST_COUNTED_MONTH; month++) {
    const firstSunday = findFirstSunday(date.year, month);
    if (dayOfYear < firstSunday) break;
    found = { month, firstSunday };
  }
  return found;
}

/** Octobre en 1960 : la IIIe semaine disparaît si le premier dimanche tombe du 4 au 7 (`Date` l. 230-237). */
function adjustOctoberWeek(week: number, firstSundayDayOfYear: number, year: number): number {
  const firstSundayDay = firstSundayDayOfYear - computeDayOfYear({ year, month: 10, day: 1 }) + 1;
  return week >= 2 && firstSundayDay >= 4 ? week + 1 : week;
}

/** Novembre : semaines comptées depuis l'Avent ; la IIe disparaît toujours en 1960 (`Date` l. 239-244). */
function countNovemberWeek(dayOfYear: number, advent: number): number {
  const week = 4 - Math.floor((advent - dayOfYear - 1) / 7);
  return week === 1 ? 0 : week;
}

/**
 * Semaine du mois d'un jour, au format de DO `<mois><semaine>-<jour>` (`093-3` : mercredi de la
 * IIIe semaine de septembre), ou `null` avant le premier dimanche d'août et à partir du Ier dimanche de
 * l'Avent (`monthday`, `Date` l. 192-250, rubriques de 1960).
 * @param date Date acceptée (1583 à 4099).
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeMonthWeek(date: CivilDate): string | null {
  assertSupportedCivilDate(date);
  if (date.month < 7) return null;
  const dayOfYear = computeDayOfYear(date);
  const found = findLiturgicalMonth(date, dayOfYear);
  if (found === null) return null;
  const advent = computeDayOfYear(computeFirstAdventSunday(date.year));
  if (found.month > 10 && dayOfYear >= advent) return null;
  let week = Math.trunc((dayOfYear - found.firstSunday) / 7);
  if (found.month === 10) week = adjustOctoberWeek(week, found.firstSunday, date.year);
  if (found.month === 11) week = countNovemberWeek(dayOfYear, advent);
  const month = String(found.month).padStart(2, '0');
  return `${month}${week + 1}-${computeDayOfWeek(date)}`;
}
