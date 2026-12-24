/**
 * Outils communs des scripts de page. « Aujourd'hui » vient de l'horloge de l'appareil : rien n'est
 * envoyé, rien n'est gardé.
 */
import { formatLocalDate, type CalendarDay } from '../calendar/calendar-day.ts';
import {
  capitalize,
  describeClass,
  describeColor,
  OPEN_RUBRICS_LABEL,
  type TextPart,
} from '../calendar/wording.ts';

/**
 * Élément de la page.
 * @throws {Error} si la page ne le contient pas.
 */
export function getElement<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`Élément absent de la page : ${id}.`);
  return element as T;
}

/** Crée un élément, avec ses attributs et son contenu. */
export function createNode(
  tag: string,
  attributes: Readonly<Record<string, string>> = {},
  ...children: (Node | string)[]
): HTMLElement {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** Texte avec lettres supérieures, en nœuds de la page. */
export const createText = (parts: readonly TextPart[]): (Node | string)[] =>
  parts.map((part) => (typeof part === 'string' ? part : createNode('sup', {}, part.superscript)));

/** Jours écrits dans la page à la construction (`CalendarData.astro`). */
export const readDays = (): CalendarDay[] =>
  JSON.parse(getElement('calendar-data').textContent ?? '[]') as CalendarDay[];

/**
 * Date de l'appareil. Une page restée ouverte (ou rendue par « Précédent ») se recharge quand le jour a
 * changé : « aujourd'hui » ne peut pas rester faux.
 */
export function watchToday(): string {
  const today = formatLocalDate(new Date());
  const reloadIfStale = () => {
    if (!document.hidden && formatLocalDate(new Date()) !== today) location.reload();
  };
  document.addEventListener('visibilitychange', reloadIfStale);
  addEventListener('pageshow', reloadIfStale);
  return today;
}

/** Donne à l'en-tête et au bandeau la couleur d'un jour. Avant ce script, `day-color.ts` a posé la première. */
export function paintDay(day: CalendarDay): void {
  document.documentElement.dataset.day = day.color;
}

/** « 1re classe, couleur de l'office : violet ». */
export const createFacts = (day: CalendarDay): HTMLElement =>
  createNode(
    'p',
    { class: 'facts' },
    ...createText(describeClass(day.classNumber)),
    ', couleur de ',
    // Groupe non coupé, et non une espace insécable : Hoefler Text la dessine bien trop large.
    createNode('span', { class: 'unbroken' }, 'l’office :'),
    ' ',
    createNode('b', {}, describeColor(day)),
  );

/** Mention d'un jour que touche une question de rubriques ouverte ; rien pour les autres jours. */
export function createRubricsNote(day: CalendarDay, url: string): HTMLElement[] {
  if (!day.hasOpenRubrics) return [];
  const link = createNode('a', { class: 'target', href: url }, capitalize(OPEN_RUBRICS_LABEL));
  return [createNode('p', { class: 'open-rubrics' }, link)];
}

/** Écrit un jour : titre, classe et couleur, et la mention des rubriques ouvertes. */
export function showDay(root: HTMLElement, day: CalendarDay): void {
  root.dataset.color = day.color;
  root.replaceChildren(
    createNode('p', { class: 'title', lang: 'la' }, day.title),
    createFacts(day),
    ...createRubricsNote(day, root.dataset.rubricsUrl ?? ''),
  );
}
