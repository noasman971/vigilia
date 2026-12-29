// Semaine du lendemain, d'après Date.pm (`getweek`, paramètre `$tomorrow`) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
import type { TextDomain } from '@vigilia/content-schema';
import {
  computeDayOfYear,
  convertDayOfYearToDate,
  countDaysInYear,
  type CivilDate,
} from '../dates/civil-date.ts';
import { computeLiturgicalWeek, type LiturgicalWeek } from '../dates/liturgical-week.ts';

/**
 * Lendemain d'un jour.
 * @param date Date acceptée.
 */
export function computeNextDay(date: CivilDate): CivilDate {
  const dayOfYear = computeDayOfYear(date);
  if (dayOfYear === countDaysInYear(date.year)) return { year: date.year + 1, month: 1, day: 1 };
  return convertDayOfYearToDate(date.year, dayOfYear + 1);
}

/**
 * Nom de la semaine du lendemain, vu de la veille (`getweek` avec `$tomorrow`, `Date` l. 22-78 ; lot L6). DO
 * ajoute 1 au jour sans changer de mois ni d'année : le 31 décembre au soir, le lendemain s'appelle `Nat32`, et
 * non `Nat01`. Aucun fichier ne porte ce nom : ce soir-là, le lendemain n'a pas d'office du temporal. Tout autre
 * soir, le nom est celui du lendemain.
 * @param date Jour où l'on est (la veille).
 * @param domain `horas` ou `missa`.
 * @throws RangeError si le lendemain n'est pas une date acceptée.
 */
export function computeNextDayWeek(date: CivilDate, domain: TextDomain): LiturgicalWeek {
  if (date.month === 12 && date.day === 31) return 'Nat32';
  return computeLiturgicalWeek(computeNextDay(date), domain);
}
