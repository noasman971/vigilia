/** Outils communs des vues : elles rendent du HTML, le même à la construction et dans le navigateur. */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { drawRays, RAYS_VIEW_BOX } from '../content/engraved-rays.ts';
import type { CalendarDay } from '../content/calendar-day.ts';
import { findFile, type Language, type SiteContent } from '../content/site-content.ts';
import { capitalize, describeColor } from '../content/wording.ts';

/** Dépôt public du code. */
export const SOURCE_CODE_URL = 'https://github.com/noasman971/vigilia';

/** Texte sûr dans une page ; la croix et l'astérisque du latin sont rouges. */
export const escapeText = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')
    .replace(/✠/g, '<span class="red">✠</span>')
    .replace(/ \*/g, ' <span class="red">*</span>');

/** Le texte, si la condition est vraie. */
export const when = (condition: boolean, html: string): string => (condition ? html : '');

/** Titre d'un jour : en français, ou en latin quand la traduction manque. */
export function renderDayTitle(content: SiteContent, day: CalendarDay): string {
  const french = content.titles[day.date];
  return french === undefined
    ? `<span lang="la">${escapeText(day.title)}</span>`
    : `<span>${escapeText(french)}</span>`;
}

/** Couleur d'une pastille : le blanc y est vraiment blanc. */
export const paintSwatch = (color: LiturgicalColor): string =>
  `--c:${color === 'white' ? '#fff' : `var(--day-${color})`}`;

/** « Violet », avec sa pastille. */
export const renderColor = (color: LiturgicalColor): string =>
  `<span class="cou" style="${paintSwatch(color)}">${capitalize(describeColor(color))}</span>`;

/** Gravures, par leur nom de fichier, avec ce qu'elles montrent. */
const ENGRAVINGS = {
  autel: 'Le prêtre et ses ministres à l’autel',
  elevation: 'L’élévation du calice',
  saints: 'Les saints autour de l’Agneau',
  communion: 'Le prêtre présente l’hostie',
  croix: 'Le Christ en croix, avec Marie et saint Jean',
} as const;
export type Engraving = keyof typeof ENGRAVINGS;

/** Gravure de chaque couleur liturgique. */
export const ENGRAVING_BY_COLOR: Readonly<Record<LiturgicalColor, Engraving>> = {
  violet: 'autel',
  rose: 'autel',
  white: 'elevation',
  red: 'saints',
  green: 'communion',
  black: 'croix',
};

/**
 * Une gravure, ou des rayons à sa place quand le fichier manque.
 * @param options `alt` : autre description, vide pour un simple décor ; `isLazy` : chargée au défilement.
 */
export function renderEngraving(
  content: SiteContent,
  name: Engraving,
  options: { readonly alt?: string; readonly isLazy?: boolean } = {},
): string {
  const url = findFile(content, `img/${name}.webp`);
  if (url === null) {
    return `<svg class="rayons" viewBox="${RAYS_VIEW_BOX}" aria-hidden="true"><path fill="currentColor" d="${drawRays()}"/></svg>`;
  }
  return `<img src="${url}" alt="${options.alt ?? ENGRAVINGS[name]}"${when(options.isLazy === true, ' loading="lazy"')}>`;
}

const LANGUAGES: readonly (readonly [Language, string])[] = [
  ['both', 'Latin et français'],
  ['la', 'Latin'],
  ['fr', 'Français'],
];

/** Boutons de langue. */
export const renderLanguageButtons = (current: Language): string =>
  LANGUAGES.map(
    ([language, label]) =>
      `<button data-language="${language}" aria-pressed="${language === current}">${label}</button>`,
  ).join('');

/** Boutons de taille du texte. */
export const SIZE_BUTTONS =
  '<button data-size="-2" aria-label="Texte plus petit">A−</button><button data-size="2" aria-label="Texte plus grand">A+</button>';

/** Ligne d'un contenu que le propriétaire doit fournir. */
export const renderToProvide = (term: string): string =>
  `<div><dt>${term}</dt><dd><span class="af">À fournir</span></dd></div>`;
