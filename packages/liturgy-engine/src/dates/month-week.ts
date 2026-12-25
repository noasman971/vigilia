// Semaines des mois d'août à novembre, d'après Date.pm (`monthday`) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Semaine du mois liturgique, d'août à novembre (ADR 0008, section 5.1 ; `docs/calendrier.md`,
 * « Semaines »). Port de `monthday` (`Date` l. 192-250) pour les rubriques de 1960 (`$modernstyle`
 * vrai, `SS` l. 885) et pour le jour même (le paramètre « lendemain » relève de la concurrence, en
 * phase 5). Lignes relues le 10 décembre 2026 dans la copie (commit `12159e71…`).
 *
 * `officestring` (`SS` l. 860-917, lot P09) s'en sert pour les féries d'août à novembre ; les
 * Quatre-Temps de septembre en viennent (`093-3`, `093-5`, `093-6` ; décision `septemberEmberDays`).
 * Les semaines omises en octobre et en novembre ont deux lectures, calculées ici toutes deux ; la décision
 * `monthWeeksOctoberNovember` (provisoire sur `do`, à valider par le propriétaire) choisit pour les heures de
 * l'office (`concurrence/month-week-decisions.ts`, lot L7). Le calendrier et la messe gardent `do`.
 */
import {
  assertSupportedCivilDate,
  computeDayOfWeek,
  computeDayOfYear,
  type CivilDate,
} from './civil-date.ts';
import { computeFirstAdventSunday } from './computus.ts';

/**
 * Lecture des semaines omises en octobre et en novembre : une option de la décision
 * `monthWeeksOctoberNovember` (`docs/decisions-rubriques.md`, phase 5).
 * - `do` : comme DO (`Date` l. 230-244). Octobre perd sa IIIe semaine quand son premier dimanche tombe
 *   du 4 au 7 ; novembre se compte depuis l'Avent et perd sa IIe semaine (et sa Ire quand il n'a que
 *   trois dimanches avant l'Avent).
 * - `last-weeks-omitted` : CR n. 19 et 225 lus à la lettre (à vérifier) : semaines comptées depuis le
 *   premier dimanche du mois ; celles qu'empêche le mois suivant ou l'Avent, les dernières, sont omises.
 *
 * Août et septembre : les deux lectures donnent la même semaine.
 */
export type MonthWeekReading = 'do' | 'last-weeks-omitted';

/** Mois liturgiques comptés : août à décembre (`Date` l. 206). */
const FIRST_COUNTED_MONTH = 8;
const LAST_COUNTED_MONTH = 12;

/** Mois liturgique d'un jour : mois et jour de l'année de son premier dimanche. */
type LiturgicalMonth = { readonly month: number; readonly firstSunday: number };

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
function findLiturgicalMonth(date: CivilDate, dayOfYear: number): LiturgicalMonth | null {
  let found: LiturgicalMonth | null = null;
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

/**
 * Novembre en 1960 : semaines comptées depuis l'Avent, la IIe toujours ôtée (`Date` l. 239-244). Avec
 * trois dimanches avant l'Avent, la Ire manque aussi : le premier dimanche est le IIIe (2022-11-06).
 */
function countNovemberWeek(dayOfYear: number, advent: number): number {
  const week = 4 - Math.floor((advent - dayOfYear - 1) / 7);
  return week === 1 ? 0 : week;
}

/** Semaine comptée depuis le premier dimanche du mois (0 pour la Ire), selon la lecture. */
function countWeek(
  found: LiturgicalMonth,
  dayOfYear: number,
  advent: number,
  year: number,
  reading: MonthWeekReading,
): number {
  const week = Math.trunc((dayOfYear - found.firstSunday) / 7);
  if (reading === 'last-weeks-omitted') return week;
  if (found.month === 10) return adjustOctoberWeek(week, found.firstSunday, year);
  if (found.month === 11) return countNovemberWeek(dayOfYear, advent);
  return week;
}

/**
 * Semaine du mois d'un jour, au format de DO `<mois><semaine>-<jour>` (`093-3` : mercredi de la
 * IIIe semaine de septembre), ou `null` avant le premier dimanche d'août et à partir du Ier dimanche de
 * l'Avent (`monthday`, `Date` l. 192-250, rubriques de 1960).
 * @param date Date acceptée (1583 à 4099).
 * @param reading Lecture des semaines omises en octobre et en novembre (décision
 *   `monthWeeksOctoberNovember`) : l'option retenue pour les heures de l'office, `do` ailleurs.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeMonthWeek(date: CivilDate, reading: MonthWeekReading): string | null {
  assertSupportedCivilDate(date);
  if (date.month < 7) return null;
  const dayOfYear = computeDayOfYear(date);
  const found = findLiturgicalMonth(date, dayOfYear);
  if (found === null) return null;
  const advent = computeDayOfYear(computeFirstAdventSunday(date.year));
  if (found.month > 10 && dayOfYear >= advent) return null;
  const week = countWeek(found, dayOfYear, advent, date.year, reading);
  const month = String(found.month).padStart(2, '0');
  return `${month}${week + 1}-${computeDayOfWeek(date)}`;
}
