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

/** Écrit un jour : titre, classe et couleur, et la mention des rubriques ouvertes. */
export function showDay(root: HTMLElement, day: CalendarDay): void {
  root.dataset.color = day.color;
  root.replaceChildren(
    createNode('p', { class: 'title', lang: 'la' }, day.title),
    createNode(
      'p',
      { class: 'facts' },
      ...createText(describeClass(day.classNumber)),
      ', couleur de ',
      // Groupe non coupé, et non une espace insécable : Hoefler Text la dessine bien trop large.
      createNode('span', { class: 'unbroken' }, 'l’office :'),
      ' ',
      createNode('b', {}, describeColor(day)),
    ),
  );
  if (!day.hasOpenRubrics) return;
  const link = createNode(
    'a',
    { class: 'target', href: root.dataset.rubricsUrl ?? '' },
    capitalize(OPEN_RUBRICS_LABEL),
  );
  root.append(createNode('p', { class: 'open-rubrics' }, link));
}
