/** Calendrier : grille du mois, et fiche du jour choisi. Sans JavaScript, une liste par mois. */
import { getMonthKey, getWeekday, listMonths, type CalendarDay } from '../content/calendar-day.ts';
import { hasPage, linkTo, type SiteContent, type SiteState } from '../content/site-content.ts';
import {
  capitalize,
  describeClass,
  describeColor,
  describeDate,
  describeFullDate,
  describeMonth,
} from '../content/wording.ts';
import { escapeText, paintSwatch, renderColor, renderDayTitle, when } from './html.ts';

const WEEK = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const LEGEND = ['violet', 'white', 'red', 'green', 'black'] as const;

function renderCell(content: SiteContent, state: SiteState, day: CalendarDay): string {
  const french = content.titles[day.date];
  const title = escapeText(french ?? day.title);
  const classes = `k${day.classNumber}${when(day.date === state.today, ' auj1')}`;
  const label = `${describeDate(day.date)}, ${title}, ${describeColor(day.color)}`;
  return `<button class="${classes}" style="${paintSwatch(day.color)}" data-day="${day.date}" aria-pressed="${day.date === state.day}"${when(day.date === state.today, ' aria-current="date"')} aria-label="${label}"><b>${Number(day.date.slice(8))}</b><i${when(french === undefined, ' lang="la"')}>${title}</i></button>`;
}

function renderMonth(content: SiteContent, state: SiteState): string {
  const months = listMonths(content.days);
  const index = months.indexOf(state.month);
  const days = content.days.filter(({ date }) => getMonthKey(date) === state.month);
  const offset = (getWeekday(`${state.month}-01`) + 6) % 7;
  const step = (month: string | undefined, label: string, sign: string) =>
    `<button data-month="${month ?? ''}" aria-label="${label}"${when(month === undefined, ' disabled')}>${sign}</button>`;
  return `<div class="mo">${step(months[index - 1], 'Mois précédent', '‹')}<h2>${describeMonth(state.month)}</h2>${step(months[index + 1], 'Mois suivant', '›')}</div><div class="gr">${WEEK.map((name) => `<span>${name}</span>`).join('')}${'<i></i>'.repeat(offset)}${days.map((day) => renderCell(content, state, day)).join('')}</div><div class="leg">${LEGEND.map((color) => `<span><span class="pt" style="${paintSwatch(color)}"></span>${capitalize(describeColor(color))}</span>`).join('')}</div>`;
}

function renderSheet(content: SiteContent, day: CalendarDay): string {
  const latin = when(
    content.titles[day.date] !== undefined,
    `<p lang="la"><i>${escapeText(day.title)}</i></p>`,
  );
  const read = day.massCount > 1 ? `Lire les ${day.massCount} messes` : 'Lire la messe';
  return `<aside class="fic" aria-label="Jour choisi"><p class="s">${capitalize(describeFullDate(day.date))}</p><h2>${renderDayTitle(content, day)}</h2>${latin}<p>${capitalize(describeClass(day.classNumber))}. ${renderColor(day.color)}</p>${when(hasPage(content, 'messe'), `<a class="bt p" href="${linkTo(content, 'messe')}">${read}</a>`)}<p class="s" style="margin:18px 0 0;font-size:16px">Calculé par le moteur de Vigilia. Quelques jours dépendent de questions de rubriques encore ouvertes.</p></aside>`;
}

/** Page du calendrier, sur le jour et le mois choisis. */
export function renderCalendar(content: SiteContent, state: SiteState): string {
  const day = content.days.find(({ date }) => date === state.day);
  return `<section class="b" style="padding-top:44px"><h1 style="margin-bottom:26px">Calendrier de 1962</h1><div class="cal"><div>${renderMonth(content, state)}</div>${day === undefined ? '' : renderSheet(content, day)}</div></section>`;
}

/** Tout le calendrier en listes : la page telle qu'elle est écrite, avant tout script. */
export function renderCalendarLists(content: SiteContent): string {
  const months = listMonths(content.days).map((month) => {
    const days = content.days
      .filter(({ date }) => getMonthKey(date) === month)
      .map(
        (day) =>
          `<li id="j${day.date}"><p style="margin:12px 0"><b>${renderDayTitle(content, day)}</b><span class="s">${capitalize(describeDate(day.date))}, ${describeClass(day.classNumber)}, ${describeColor(day.color)}</span></p></li>`,
      );
    return `<h2 style="margin:36px 0 12px">${describeMonth(month)}</h2><ol class="lst">${days.join('')}</ol>`;
  });
  return `<section class="b" style="padding-top:44px"><h1>Calendrier de 1962</h1>${months.join('')}</section>`;
}
