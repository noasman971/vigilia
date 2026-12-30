/**
 * Mots affichés pour un jour : couleur, classe, date.
 *
 * Écrits ici, sans `Intl` : Hermes et chaque téléphone ont leurs propres données de langue, donc un
 * résultat qui changerait d'un appareil à l'autre. Une classe a deux formes, car un lecteur d'écran lit
 * mal « 2e ».
 */
import {
  computeDayOfWeek,
  parseCivilDate,
  type LiturgicalClassNumber,
  type LiturgicalColor,
} from '@vigilia/liturgy-engine';

/** Noms des couleurs, en minuscules : la forme dite au milieu d'une phrase. */
export const COLOR_NAMES: Readonly<Record<LiturgicalColor, string>> = {
  violet: 'violet',
  white: 'blanc',
  red: 'rouge',
  green: 'vert',
  rose: 'rose',
  black: 'noir',
};

/** Classe d'un jour, à l'écran (vrais exposants, qu'EB Garamond possède) et pour le lecteur d'écran. */
export type ClassWords = { readonly written: string; readonly spoken: string };

export const CLASS_WORDS: Readonly<Record<LiturgicalClassNumber, ClassWords>> = {
  1: { written: '1ʳᵉ classe', spoken: 'première classe' },
  2: { written: '2ᵉ classe', spoken: 'deuxième classe' },
  3: { written: '3ᵉ classe', spoken: 'troisième classe' },
  4: { written: '4ᵉ classe', spoken: 'quatrième classe' },
};

/** Jours de la semaine, dimanche en tête comme `DayOfWeek` du moteur. */
export const WEEKDAY_NAMES = [
  'dimanche',
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
] as const;

export const MONTH_NAMES = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const;

/** Première lettre en capitale : « août » devient « Août ». */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** « Violet », ou « Violet ou rose » si une autre couleur est permise ce jour-là. */
export function formatColorName(color: LiturgicalColor, allowed: LiturgicalColor | null = null): string {
  const name = capitalize(COLOR_NAMES[color]);
  return allowed === null ? name : `${name} ou ${COLOR_NAMES[allowed]}`;
}

/**
 * Date en toutes lettres : « Mercredi 23 décembre 2026 », « Vendredi 1er janvier 2027 ». À l'écran, `AppText` met
 * « er » en exposant.
 * @param date Date « AAAA-MM-JJ ».
 * @param withYear Faux : sans l'année, pour une case du calendrier.
 * @throws RangeError si la date n'existe pas.
 */
export function formatLongDate(date: string, withYear = true): string {
  const civilDate = parseCivilDate(date);
  const weekday = capitalize(WEEKDAY_NAMES[computeDayOfWeek(civilDate)]);
  const day = civilDate.day === 1 ? '1er' : String(civilDate.day);
  const words = [weekday, day, MONTH_NAMES[civilDate.month - 1]];
  return (withYear ? [...words, civilDate.year] : words).join(' ');
}

/** « mer » : le jour de la semaine en trois lettres, sous un quantième. */
export const formatShortWeekday = (date: string): string =>
  WEEKDAY_NAMES[computeDayOfWeek(parseCivilDate(date))].slice(0, 3);
