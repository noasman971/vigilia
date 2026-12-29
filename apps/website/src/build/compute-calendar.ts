/** Calcul des jours du site par le moteur, sans lire de fichier. */
import type { CalendarData } from '@vigilia/content-reader';
import {
  computeLiturgicalDay,
  countDaysInMonth,
  createCivilDate,
  DEFAULT_ENGINE_SETTINGS,
  findRubricDecision,
  formatCivilDate,
  type AppliedDecision,
  type CivilDate,
  type LiturgicalDay,
} from '@vigilia/liturgy-engine';
import type { CalendarDay } from '../calendar/calendar-day.ts';

/**
 * Jours à calculer : du premier jour du mois de la construction au 31 décembre de l'année suivante.
 * @param year Année de la construction.
 * @param month Mois de la construction (1 à 12).
 */
export function listSiteDates(year: number, month: number): CivilDate[] {
  const dates: CivilDate[] = [];
  for (let index = month - 1; index < 24; index++) {
    const [currentYear, currentMonth] = [year + Math.floor(index / 12), (index % 12) + 1];
    for (let day = 1; day <= countDaysInMonth(currentYear, currentMonth); day++) {
      dates.push(createCivilDate(currentYear, currentMonth, day));
    }
  }
  return dates;
}

/** Vrai si les lectures possibles d'une question encore ouverte diffèrent ce jour-là. */
function isOpenDecision(applied: AppliedDecision): boolean {
  if (!applied.optionsDisagree) return false;
  const decision = findRubricDecision(applied.decisionId);
  return decision !== null && decision.status.state !== 'decided';
}

/**
 * Ce que le site montre d'un jour calculé.
 * @throws {Error} si le moteur ne donne ni titre, ni classe, ni couleur : le site n'en invente pas.
 */
export function toCalendarDay(day: LiturgicalDay): CalendarDay {
  const date = formatCivilDate(day.date);
  const title = day.office.precedence.rankLine?.title.trim() ?? '';
  const { classNumber } = day.office.liturgicalClass;
  if (title === '' || classNumber === null || day.color === null) {
    throw new Error(`Calendrier du site : titre, classe ou couleur absent le ${date}.`);
  }
  return {
    date,
    weekday: day.dayOfWeek,
    title,
    classNumber,
    color: day.color.color,
    permittedColor: day.color.permittedColor,
    hasOpenRubrics: day.explanation.decisions.some(isOpenDecision),
  };
}

/** Calcule les jours donnés, avec les réglages par défaut du moteur. */
export const computeCalendar = (dates: readonly CivilDate[], data: CalendarData): CalendarDay[] =>
  dates.map((date) => toCalendarDay(computeLiturgicalDay(date, data, DEFAULT_ENGINE_SETTINGS)));
