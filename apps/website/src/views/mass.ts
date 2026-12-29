/** Messe du jour : le propre, en latin et en français. */
import { BLANK_LINE, type MassLine } from '../content/mass-lines.ts';
import {
  hasDay,
  hasPage,
  linkTo,
  type SiteContent,
  type SiteMass,
  type SiteState,
  type Translation,
} from '../content/site-content.ts';
import {
  capitalize,
  describeClass,
  describeColor,
  describeFullDate,
  describeLimits,
  describeWeekday,
} from '../content/wording.ts';
import { escapeText, renderDayTitle, renderLanguageButtons, SIZE_BUTTONS, when } from './html.ts';

/** Parties de la messe, dans l'ordre, sous leur nom français. */
const SECTION_NAMES: Readonly<Record<string, string>> = {
  Prelude: 'Avant la messe',
  Introitus: 'Introït',
  Oratio: 'Collecte',
  Lectio: 'Épître',
  Graduale: 'Graduel',
  Evangelium: 'Évangile',
  Offertorium: 'Offertoire',
  Secreta: 'Secrète',
  Prefatio: 'Préface',
  Communio: 'Communion',
  Postcommunio: 'Postcommunion',
  'Post Missam': 'Après la messe',
};
/** Parties qui s'ouvrent sans grande lettre rouge. */
const PLAIN_SECTIONS: ReadonlySet<string> = new Set(['Lectio', 'Evangelium', 'Prelude', 'Post Missam']);
const MARKS = { v: '<span class="red">℣.</span> ', r: '<span class="red">℟.</span> ' } as const;

const getAnchor = (name: string): string => name.toLowerCase().replace(' ', '-');

/** Nom d'une partie. Les vendredi et samedi saints n'en ont qu'une : elle porte le titre du jour. */
const renderSectionName = (mass: SiteMass, name: string): string =>
  mass.sections.length === 1
    ? `<span lang="la">${escapeText(mass.title)}</span>`
    : (SECTION_NAMES[name] ?? escapeText(name));

/** Messe choisie, ou la dernière du jour : à Noël, celle du jour. */
export const selectMass = (masses: readonly SiteMass[], massId: string): SiteMass | undefined =>
  masses.find(({ id }) => id === massId) ?? masses.at(-1);

function renderLatin(name: string, lines: readonly MassLine[]): string {
  const firstText = lines.findIndex(([kind]) => kind === 't');
  const opensWithVerse = lines.slice(0, firstText).some(([kind]) => kind === 'v');
  const hasInitial = !opensWithVerse && !PLAIN_SECTIONS.has(name);
  return lines
    .map(([kind, text], index) => {
      if (kind === 'ref') return when(name !== 'Prefatio', `<p class="ref">${escapeText(text)}</p>`);
      if (kind === 'h') return `<h3 style="margin:20px 0 8px">${escapeText(text)}</h3>`;
      // Marque de la base entre deux oraisons : montrée, mais tue par les lecteurs d'écran.
      if (text === BLANK_LINE) return `<p aria-hidden="true">${BLANK_LINE}</p>`;
      const mark = kind === 't' ? '' : MARKS[kind];
      return `<p${when(index === firstText && hasInitial, ' class="cap"')}>${mark}${escapeText(text)}</p>`;
    })
    .join('');
}

function renderFrench(translation: Translation | undefined): string {
  if (translation === undefined) return '<p class="abs">Traduction à fournir.</p>';
  const [reference, text] = translation;
  return `${reference === null ? '' : `<p class="ref">${escapeText(reference)}</p>`}<p>${escapeText(text)}</p>`;
}

/** Bouton d'une messe : « Nuit », ou le nom latin du moteur quand le français manque. */
function renderMassChoice(mass: SiteMass, index: number, isSelected: boolean): string {
  const french = mass.label?.split(', messe ')[1]?.replace(/^(de la |de l’|du )/, '');
  const latin = mass.choice === null || /^\d+$/.test(mass.choice) ? undefined : mass.choice;
  const lang = when(french === undefined && latin !== undefined, ' lang="la"');
  return `<button data-mass="${mass.id}" aria-pressed="${isSelected}"${lang}>${escapeText(capitalize(french ?? latin ?? `Messe ${index + 1}`))}</button>`;
}

function renderHeader(
  content: SiteContent,
  state: SiteState,
  masses: readonly SiteMass[],
  mass: SiteMass,
): string {
  const index = content.days.findIndex(({ date }) => date === state.day);
  const day = content.days[index];
  if (day === undefined) return '';
  const [previous, next] = [content.days[index - 1], content.days[index + 1]];
  const name = (date: string | undefined) => (date === undefined ? '' : capitalize(describeWeekday(date)));
  const several =
    mass.label === null ? `<span lang="la">${escapeText(mass.title)}</span>` : escapeText(mass.label);
  return `<section class="b mt"><div><h1>${masses.length > 1 ? several : renderDayTitle(content, day)}</h1><p>${capitalize(describeFullDate(day.date))}, ${describeClass(day.classNumber)}, ${describeColor(day.color)}</p></div><div class="row"><button data-step="-1"${when(previous === undefined, ' disabled')}>‹ ${name(previous?.date)}</button>${when(hasDay(content, state.today) && day.date !== state.today, `<button data-day="${state.today}">Aujourd’hui</button>`)}<button data-step="1"${when(next === undefined, ' disabled')}>${name(next?.date)} ›</button></div></section>`;
}

/**
 * Page de la messe.
 * @param masses Messes du jour montré.
 */
export function renderMass(content: SiteContent, state: SiteState, masses: readonly SiteMass[]): string {
  const mass = selectMass(masses, state.massId);
  if (mass === undefined) return renderMassLimits(content);
  const isTranslated = Object.keys(mass.french).length > 0;
  const language = isTranslated ? state.language : 'la';
  const outline = mass.sections.map(
    ([name]) =>
      `<a href="#${getAnchor(name)}">${renderSectionName(mass, name)}<span>${escapeText(mass.french[name]?.[0]?.replace('Saint ', '') ?? '')}</span></a>`,
  );
  const choices =
    masses.length > 1 ? masses.map((item, index) => renderMassChoice(item, index, item === mass)) : [];
  const sections = mass.sections.map(
    ([name, lines]) =>
      `<section id="${getAnchor(name)}"><h2>${renderSectionName(mass, name)}</h2><div class="duo${when(language !== 'both', ' un')}">${when(language !== 'fr', `<div lang="la">${renderLatin(name, lines)}</div>`)}${when(language !== 'la', `<div>${renderFrench(mass.french[name])}</div>`)}</div></section>`,
  );
  return `${renderHeader(content, state, masses, mass)}<div class="b lec"><aside><h2 style="font-size:26px;margin-bottom:8px">Au fil de la messe</h2><nav aria-label="Parties de la messe">${outline.join('')}</nav></aside><div class="txt"><div class="opt">${choices.join('')}${when(isTranslated, renderLanguageButtons(state.language))}${SIZE_BUTTONS}</div>${when(!isTranslated, '<p class="abs">Traduction à fournir.</p>')}${sections.join('')}${when(hasPage(content, 'missel'), `<p style="margin-top:26px"><a class="bt p" href="${linkTo(content, 'missel')}">Suivre la messe entière</a></p>`)}</div></div>`;
}

/** Date de l'appareil hors du calendrier : aucune messe n'est présentée comme celle du jour. */
const renderMassLimits = (content: SiteContent): string =>
  `<section class="b"><h1>Messe du jour</h1><p style="margin:22px 0">${describeLimits(content.days)}</p><a class="bt p" href="${linkTo(content, 'calendrier')}">Voir tout le calendrier</a></section>`;

/** Page de la messe avant tout script : le jour vient de l'appareil. */
export const renderMassFallback = (): string =>
  '<section class="b"><h1>Messe du jour</h1><p style="margin-top:22px">Cette page lit la date de l’appareil pour choisir la messe. Elle a besoin de JavaScript.</p></section>';
