/** Prières : la liste, et la page de chacune. */
import { linkTo, type Language, type Prayer, type SiteContent } from '../content/site-content.ts';
import {
  escapeText,
  renderEngraving,
  renderLanguageButtons,
  SIZE_BUTTONS,
  when,
  type Engraving,
} from './html.ts';
import { renderRosaryCards } from './shared.ts';

/** Gravure de chaque groupe de prières ; les autres groupes ont l'autel. */
const ENGRAVING_BY_GROUP: Readonly<Record<string, Engraving>> = {
  'Avec Marie': 'croix',
  Confession: 'croix',
  'À la messe': 'communion',
  'Pour les études': 'saints',
  'Chaque jour': 'elevation',
};

/** Versets et répons : chacun sur sa ligne, avec son signe rouge. */
const renderVerses = (text: string): string =>
  escapeText(text).replace(
    /\s*([℣℟])\./g,
    (_match, sign: string, index: number) => `${index > 0 ? '<br>' : ''}<span class="red">${sign}.</span>`,
  );

const getInitialClass = (text: string): string => (/^[℣℟]/.test(text) ? '' : 'cap');

/** Page d'une prière, ou chaîne vide si elle n'existe pas. */
export function renderPrayer(content: SiteContent, key: string, language: Language): string {
  const prayer = content.prayers.textes[key];
  if (prayer === undefined) return '';
  const group = content.prayers.groupes.find(([, keys]) => keys.includes(key))?.[0] ?? '';
  const [title, latin, french, note] = prayer;
  const showsLatin = latin !== null && language !== 'fr';
  const showsFrench = latin === null || language !== 'la';
  const frenchClass = latin !== null && language === 'both' ? 's' : getInitialClass(french);
  return `<section class="b lire"><div class="txt"><a class="li" href="${linkTo(content, 'prieres')}">‹ Toutes les prières</a><h1 style="margin:10px 0 6px">${escapeText(title)}</h1><p class="s">${escapeText(note ?? group)}</p><div class="opt" style="margin:18px 0">${when(latin !== null, renderLanguageButtons(language))}${SIZE_BUTTONS}</div>${when(showsLatin, `<p lang="la" class="${getInitialClass(latin ?? '')}">${renderVerses(latin ?? '')}</p>`)}${when(showsFrench, `<p class="${frenchClass}">${renderVerses(french)}</p>`)}</div><div class="im">${renderEngraving(content, ENGRAVING_BY_GROUP[group] ?? 'autel', { alt: '' })}</div></section>`;
}

/** Liste des prières, par groupe, sous les chapelets. */
export function renderPrayers(content: SiteContent): string {
  const renderItem = (key: string, prayer: Prayer | undefined) =>
    prayer === undefined
      ? ''
      : `<li><a href="${linkTo(content, 'prieres', key)}"><b>${escapeText(prayer[0])}</b>${prayer[3] ? `<span class="s">${escapeText(prayer[3])}</span>` : ''}</a></li>`;
  const groups = content.prayers.groupes.map(
    ([title, keys]) =>
      `<div class="th"><h2 style="font-size:31px">${escapeText(title)}</h2><ul class="lst">${keys.map((key) => renderItem(key, content.prayers.textes[key])).join('')}</ul></div>`,
  );
  return `<section class="b"><h1>Prières</h1>${renderRosaryCards(content)}<div style="margin-top:56px">${groups.join('')}</div></section>`;
}
