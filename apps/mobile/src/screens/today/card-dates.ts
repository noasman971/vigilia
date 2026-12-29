/** Jours de la carte du calendrier : une semaine ou un mois, dimanche en tête comme dans la maquette. Pur. */
import { computeDayOfWeek, parseCivilDate } from '@vigilia/liturgy-engine';
import { addDays } from '../../liturgy/day-view.ts';
import { addMonths, listMonthDates, readMonthOf } from '../calendar/calendar-months.ts';

export type CardView = 'week' | 'month';
export type CardState = { readonly view: CardView; readonly chosenDate: string };

const DAYS_IN_WEEK = 7;

/** Semaines à montrer, sept dates chacune ; la première et la dernière d'un mois débordent sur ses voisins. */
export function listCardWeeks({ view, chosenDate }: CardState): readonly (readonly string[])[] {
  const month = readMonthOf(chosenDate);
  const first = view === 'week' ? chosenDate : `${month}-01`;
  const before = computeDayOfWeek(parseCivilDate(first));
  const count = view === 'week' ? 1 : Math.ceil((before + listMonthDates(month).length) / DAYS_IN_WEEK);
  return Array.from({ length: count }, (_, week) =>
    Array.from({ length: DAYS_IN_WEEK }, (_, day) => addDays(first, week * DAYS_IN_WEEK + day - before)),
  );
}

/** Semaine ou mois d'à côté. Un mois s'ouvre sur aujourd'hui s'il y est, sinon sur son premier jour. */
export function moveCard(state: CardState, step: 1 | -1, today: string): CardState {
  if (state.view === 'week') return { ...state, chosenDate: addDays(state.chosenDate, step * DAYS_IN_WEEK) };
  const month = addMonths(readMonthOf(state.chosenDate), step);
  if (month === null) return state;
  return { ...state, chosenDate: readMonthOf(today) === month ? today : `${month}-01` };
}
