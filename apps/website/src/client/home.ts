/** Accueil : la bande du jour, avec ses flèches, et les prochains jours de première classe. */
import { selectUpcomingFirstClass, type CalendarDay } from '../calendar/calendar-day.ts';
import {
  describeColor,
  describeFullDate,
  describeFullDateAsTitle,
  describeLimits,
  toPlainText,
} from '../calendar/wording.ts';
import {
  createFacts,
  createNode,
  createRubricsNote,
  createText,
  getElement,
  paintDay,
  readDays,
  watchToday,
} from './page.ts';

const FEAST_COUNT = 5;

const days = readDays();
const today = watchToday();
const todayIndex = days.findIndex(({ date }) => date === today);
const calendarUrl = getElement('band').dataset.calendarUrl ?? '';
const buildDayUrl = (day: CalendarDay): string => `${calendarUrl}#j${day.date}`;

const dayRoot = getElement('day');
const [previousDay, nextDay] = [
  getElement<HTMLButtonElement>('previous-day'),
  getElement<HTMLButtonElement>('next-day'),
];
let dayIndex = todayIndex;

/** Montre un jour dans la bande. L'adresse ne le garde pas : l'accueil s'ouvre toujours sur aujourd'hui. */
function selectDay(index: number): void {
  const day = days[index];
  if (day === undefined) return;
  dayIndex = index;
  paintDay(day);
  dayRoot.dataset.color = day.color;
  dayRoot.replaceChildren(
    createNode('h2', { class: 'title', lang: 'la' }, day.title),
    createNode('p', { class: 'date' }, ...createText(describeFullDateAsTitle(day))),
    createFacts(day),
    ...createRubricsNote(day, `${calendarUrl}#rubriques`),
  );
  previousDay.disabled = index === 0;
  nextDay.disabled = index === days.length - 1;
  getElement<HTMLAnchorElement>('day-link').href = buildDayUrl(day);
}

function stepTo(index: number): void {
  selectDay(index);
  const day = days[dayIndex];
  if (day === undefined) return;
  getElement('status').textContent =
    `${toPlainText(describeFullDate(day))}, ${day.title}, ${describeColor(day)}`;
}

const createFeast = (day: CalendarDay): HTMLElement =>
  createNode(
    'li',
    { 'data-color': day.color },
    createNode(
      'a',
      { href: buildDayUrl(day) },
      createNode('span', { class: 'swatch', 'aria-hidden': 'true' }),
      createNode('span', { class: 'title', lang: 'la' }, day.title),
      createNode('span', { class: 'facts' }, ...createText(describeFullDate(day)), `, ${describeColor(day)}`),
    ),
  );

if (todayIndex === -1) {
  dayRoot.replaceChildren(createNode('p', {}, describeLimits(days)));
  getElement('band').classList.add('is-out-of-range');
} else {
  selectDay(todayIndex);
  previousDay.addEventListener('click', () => stepTo(dayIndex - 1));
  nextDay.addEventListener('click', () => stepTo(dayIndex + 1));
  getElement('today').addEventListener('click', () => stepTo(todayIndex));
}

const feasts = selectUpcomingFirstClass(days, today, FEAST_COUNT);
if (feasts.length === 0) getElement('feasts-section').remove();
else getElement('feasts-list').replaceChildren(...feasts.map(createFeast));
