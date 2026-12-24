/** Recherche de la loupe : prières et jours, par mots, sans égard aux accents. */
import type { CalendarDay } from '../content/calendar-day.ts';
import { linkTo } from '../content/site-content.ts';
import { capitalize, describeFullDate } from '../content/wording.ts';
import { escapeText, renderDayTitle, when } from '../views/html.ts';
import { content, getElement, state } from './page.ts';

const MAX_DAYS = 12;
const dialog = getElement<HTMLDialogElement>('dlg');
const input = getElement<HTMLInputElement>('q');

/** « Épiphanie » et « epiphanie » se valent ; « cœlum » se trouve par « coelum ». */
const simplify = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe');

const describeForSearch = (day: CalendarDay): string =>
  `${day.title} ${content.titles[day.date] ?? ''} ${describeFullDate(day.date)} ${content.saints[day.date.slice(5)]?.[0] ?? ''}`;

const renderGroup = (title: string, margin: string, items: readonly string[]): string =>
  when(
    items.length > 0,
    `<h2 style="font-size:26px;margin:${margin}">${title}</h2><ul class="lst">${items.join('')}</ul>`,
  );

type Matcher = (text: string) => boolean;

function findPrayers(matches: Matcher): string[] {
  const keys = new Set(content.prayers.groupes.flatMap(([, group]) => group));
  return [...keys].flatMap((key) => {
    const prayer = content.prayers.textes[key];
    return prayer !== undefined && matches(`${prayer[0]} ${prayer[3] ?? ''}`)
      ? [`<li><a href="${linkTo(content, 'prieres', key)}"><b>${escapeText(prayer[0])}</b></a></li>`]
      : [];
  });
}

const findDays = (matches: Matcher): string[] =>
  content.days
    .filter((day) => day.date >= state.today && matches(describeForSearch(day)))
    .slice(0, MAX_DAYS)
    .map(
      (day) =>
        `<li><button data-day="${day.date}"><b>${renderDayTitle(content, day)}</b><span class="s">${capitalize(describeFullDate(day.date))}</span></button></li>`,
    );

function renderResults(query: string): string {
  const words = simplify(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return '<p class="s">Par exemple : Épiphanie, Joseph, 15 août, Angélus.</p>';
  const matches: Matcher = (text) => words.every((word) => simplify(text).includes(word));
  return (
    renderGroup('Prières', '14px 0 6px', findPrayers(matches)) +
      renderGroup('Jours', '18px 0 6px', findDays(matches)) ||
    '<p>Rien trouvé. Essayez un autre mot, en français ou en latin.</p>'
  );
}

const search = (): void => {
  getElement('res').innerHTML = renderResults(input.value);
};

export function openSearch(): void {
  if (!dialog.open) dialog.showModal();
  search();
  input.focus();
}

export const closeSearch = (): void => dialog.close();

input.addEventListener('input', search);
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) closeSearch();
});
