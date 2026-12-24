/** Calendrier : choisit un jour et un mois parmi ceux que la page contient déjà. */
import { getMonthKey, type CalendarDay } from '../calendar/calendar-day.ts';
import {
  describeFullDate,
  describeFullDateAsTitle,
  describeLimits,
  describeMonth,
  toPlainText,
} from '../calendar/wording.ts';
import { createText, getElement, paintDay, readDays, showDay, watchToday } from './page.ts';

const days = readDays();
const today = watchToday();
const positions = new Map(days.map((day, index) => [day.date, index]));
const monthBlocks = [...document.querySelectorAll<HTMLElement>('.month-block')];
const monthKeys = monthBlocks.map((block) => block.dataset.month ?? '');
const cells = new Map(
  [...document.querySelectorAll<HTMLAnchorElement>('.month a')].map((cell) => [cell.dataset.date, cell]),
);

const dayRoot = getElement('day');
const dateHeading = getElement('date');
const status = getElement('status');
const [previousDay, nextDay] = [
  getElement<HTMLButtonElement>('previous-day'),
  getElement<HTMLButtonElement>('next-day'),
];
const [previousMonth, nextMonth] = [
  getElement<HTMLButtonElement>('previous-month'),
  getElement<HTMLButtonElement>('next-month'),
];
const todayButton = getElement<HTMLButtonElement>('today');

/** Jour choisi et mois montré : l'un peut changer sans l'autre. */
let dayIndex = 0;
let monthIndex = 0;

/** Position du jour de l'adresse (« #j2027-05-16 »), s'il est dans le calendrier. */
const readAddress = (): number | undefined => positions.get(location.hash.replace(/^#j/, ''));

/** Resserre le bloc du jour sur sa ligne la plus longue, pour le centrer vraiment. */
function fitDayWidth(): void {
  dayRoot.style.width = '';
  const { left } = dayRoot.getBoundingClientRect();
  const range = document.createRange();
  const widths = [...dayRoot.children].flatMap((child) => {
    range.selectNodeContents(child);
    return [...range.getClientRects()].map((line) => line.right - left);
  });
  const available = dayRoot.parentElement?.clientWidth ?? 0;
  if (widths.length > 0) dayRoot.style.width = `${Math.min(Math.ceil(Math.max(...widths)) + 2, available)}px`;
}

function showMonth(index: number): void {
  monthIndex = index;
  monthBlocks.forEach((block, position) => block.classList.toggle('is-shown', position === index));
  getElement('shown-month').textContent = describeMonth(monthKeys[index] ?? '');
  previousMonth.disabled = index === 0;
  nextMonth.disabled = index === monthBlocks.length - 1;
}

/** Montre un jour et son mois, sans toucher à l'adresse ni à l'annonce. */
function selectDay(index: number): CalendarDay | undefined {
  const day = days[index];
  if (day === undefined) return undefined;
  cells.get(days[dayIndex]?.date)?.removeAttribute('aria-current');
  cells.get(day.date)?.setAttribute('aria-current', 'true');
  dayIndex = index;
  const title = describeFullDateAsTitle(day);
  dateHeading.replaceChildren(...createText(title));
  document.title = `${toPlainText(title)}, calendrier de Vigilia`;
  showDay(dayRoot, day);
  paintDay(day);
  previousDay.disabled = index === 0;
  nextDay.disabled = index === days.length - 1;
  showMonth(monthKeys.indexOf(getMonthKey(day.date)));
  fitDayWidth();
  return day;
}

/** Va à un jour : l'adresse le garde, pour le partager ou recharger la page. */
function goToDay(index: number): CalendarDay | undefined {
  const day = selectDay(index);
  if (day !== undefined) history.replaceState(null, '', `#j${day.date}`);
  return day;
}

function stepTo(index: number): void {
  const day = goToDay(index);
  if (day !== undefined) status.textContent = `${toPlainText(describeFullDate(day))}, ${day.title}`;
}

function stepMonth(step: number): void {
  showMonth(monthIndex + step);
  status.textContent = describeMonth(monthKeys[monthIndex] ?? '');
}

/** Un jour choisi dans le mois : la lecture reprend en haut, sur sa date. */
function openCell(event: MouseEvent): void {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
  const cell = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('.month a') : null;
  const index = positions.get(cell?.dataset.date ?? '');
  if (index === undefined) return;
  event.preventDefault();
  goToDay(index);
  dateHeading.focus({ preventScroll: true });
  getElement('steps').scrollIntoView({ block: 'start' });
}

// Sans JavaScript, ces ancres mènent aux cases. Ici, l'adresse choisit le jour : la page reste en haut.
for (const cell of cells.values()) cell.parentElement?.removeAttribute('id');

const todayIndex = positions.get(today);
if (todayIndex === undefined) {
  todayButton.disabled = true;
  const limits = getElement('limits');
  limits.textContent = describeLimits(days);
  limits.hidden = false;
} else {
  cells.get(today)?.classList.add('is-today');
  todayButton.addEventListener('click', () => stepTo(todayIndex));
}

previousDay.addEventListener('click', () => stepTo(dayIndex - 1));
nextDay.addEventListener('click', () => stepTo(dayIndex + 1));
previousMonth.addEventListener('click', () => stepMonth(-1));
nextMonth.addEventListener('click', () => stepMonth(1));
document.addEventListener('click', openCell);
addEventListener('resize', fitDayWidth);
addEventListener('hashchange', () => {
  const index = readAddress();
  if (index !== undefined) selectDay(index);
});

selectDay(readAddress() ?? todayIndex ?? 0);
