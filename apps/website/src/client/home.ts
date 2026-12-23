/** Accueil : le jour d'aujourd'hui et les prochains jours de première classe. */
import { selectUpcomingFirstClass, type CalendarDay } from '../calendar/calendar-day.ts';
import {
  capitalize,
  describeColor,
  describeDayAndMonth,
  describeFullDate,
  describeLimits,
  WEEKDAYS,
} from '../calendar/wording.ts';
import { createNode, createText, getElement, readDays, showDay, watchToday } from './page.ts';

const FEAST_COUNT = 5;

const createFeast = (day: CalendarDay): HTMLElement =>
  createNode(
    'li',
    { 'data-color': day.color },
    createNode('span', { class: 'diamond', 'aria-hidden': 'true' }),
    createNode('span', {}, ...createText(describeDayAndMonth(day.date))),
    createNode('span', { class: 'title', lang: 'la' }, day.title),
    createNode('span', { class: 'facts' }, `${capitalize(WEEKDAYS[day.weekday])}, ${describeColor(day)}`),
  );

const days = readDays();
const today = watchToday();
const day = days.find(({ date }) => date === today);

if (day === undefined) {
  getElement('day').replaceChildren(createNode('p', {}, describeLimits(days)));
} else {
  getElement('date').replaceChildren('Aujourd’hui, ', ...createText(describeFullDate(day)));
  showDay(getElement('day'), day);
}

const feasts = selectUpcomingFirstClass(days, today, FEAST_COUNT);
if (feasts.length === 0) getElement('feasts-section').remove();
else getElement('feasts-list').replaceChildren(...feasts.map(createFeast));
