/** Jours du cierge : ceux de la semaine et du mois, et combien se suivent. Pur, dates « AAAA-MM-JJ ». */
import { computeDayOfWeek, countDaysInMonth, parseCivilDate } from '@vigilia/liturgy-engine';
import { addDays } from '../../liturgy/day-view.ts';
import { capitalize, MONTH_NAMES } from '../../ui/liturgical-words.ts';

/** Premières lettres des jours, lundi en tête. */
export const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;

/** Rang d'un jour dans sa semaine, 0 pour lundi. */
const findWeekRank = (date: string): number => (computeDayOfWeek(parseCivilDate(date)) + 6) % 7;

/** Jours de suite jusqu'à aujourd'hui ; hier compte encore tant qu'aujourd'hui n'est pas allumé. */
export function countDaysInARow(litDays: ReadonlySet<string>, today: string): number {
  let day = litDays.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (litDays.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

/** Les sept jours de la semaine d'aujourd'hui, du lundi au dimanche. */
export function listWeekOf(today: string): readonly string[] {
  const monday = addDays(today, -findWeekRank(today));
  return DAY_LETTERS.map((_, rank) => addDays(monday, rank));
}

/** Semaines du mois d'aujourd'hui ; `null` pour une case d'un autre mois. */
export function listMonthWeeksOf(today: string): readonly (readonly (string | null)[])[] {
  const { year, month } = parseCivilDate(today);
  const firstDay = `${today.slice(0, 8)}01`;
  const days = Array.from({ length: countDaysInMonth(year, month) }, (_, index) => addDays(firstDay, index));
  const cells = [...Array<null>(findWeekRank(firstDay)).fill(null), ...days];
  return Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) =>
    DAY_LETTERS.map((_letter, rank) => cells[week * 7 + rank] ?? null),
  );
}

/** « Décembre 2026 ». */
export function nameMonthOf(today: string): string {
  const { year, month } = parseCivilDate(today);
  return `${capitalize(MONTH_NAMES[month - 1]!)} ${year}`;
}
