/**
 * Noms français des parties d'une heure, et la phrase de celles qui ne se disent pas ce jour-là. Pur.
 *
 * Mots de l'app, à valider par le propriétaire : l'étiquette latine de la base se lit toujours dessous.
 */
import type { HourPart, HourPartKey, OfficeHour } from '@vigilia/liturgy-engine';
import type { PartTitle } from '../../prayer-text/display-blocks.ts';
import { nameHour } from './hours.ts';

type PartWords = {
  readonly title: string;
  /** « Pas d'hymne ». */
  readonly absence: string;
};

/** Cantiques de l'Évangile, par leur numéro dans la base (`PsalmReference.number`). */
const GOSPEL_CANTICLES: Readonly<Record<number, string>> = {
  231: 'Cantique de Zacharie',
  232: 'Cantique de la Vierge',
  233: 'Cantique de Siméon',
};
const GOSPEL_CANTICLE_OF_HOUR: Partial<Readonly<Record<OfficeHour, number>>> = {
  lauds: 231,
  vespers: 232,
  compline: 233,
};

/** Nom français d'un cantique de l'Évangile. `null` pour tout autre : l'app n'en a pas, son titre reste latin. */
export const nameGospelCanticle = (number: number): string | null => GOSPEL_CANTICLES[number] ?? null;

/** Nom français du cantique de l'Évangile d'une heure, ou `null` si elle n'en a pas. */
function nameCanticleOfHour(hour: OfficeHour): string | null {
  const number = GOSPEL_CANTICLE_OF_HOUR[hour];
  return number === undefined ? null : nameGospelCanticle(number);
}

const PART_WORDS: Readonly<Record<Exclude<HourPartKey, 'special'>, PartWords>> = {
  opening: { title: 'Début', absence: 'Pas de prières du début' },
  // Une rubrique dit là qui doit dire l'heure (jours saints).
  prelude: { title: 'Avant de commencer', absence: 'Rien avant de commencer' },
  invitatory: { title: 'Invitatoire', absence: 'Pas d’invitatoire' },
  hymn: { title: 'Hymne', absence: 'Pas d’hymne' },
  psalmody: { title: 'Psaumes', absence: 'Pas de psaumes' },
  nocturns: { title: 'Nocturnes', absence: 'Pas de nocturnes' },
  chapter: { title: 'Capitule', absence: 'Pas de capitule' },
  'short-responsory': { title: 'Répons bref', absence: 'Pas de répons bref' },
  versicle: { title: 'Verset', absence: 'Pas de verset' },
  'gospel-canticle': { title: 'Cantique de l’Évangile', absence: 'Pas de cantique de l’Évangile' },
  preces: { title: 'Preces', absence: 'Pas de preces' },
  oration: { title: 'Oraison', absence: 'Pas d’oraison' },
  commemorations: { title: 'Mémoires', absence: 'Pas de mémoire' },
  martyrology: { title: 'Martyrologe', absence: 'Pas de martyrologe' },
  'chapter-office': { title: 'Office du chapitre', absence: 'Pas d’office du chapitre' },
  'short-lesson': { title: 'Leçon brève', absence: 'Pas de leçon brève' },
  litany: { title: 'Litanies', absence: 'Pas de litanies' },
  conclusion: { title: 'Conclusion', absence: 'Pas de conclusion' },
  'marian-antiphon': { title: 'Antienne à la Vierge', absence: 'Pas d’antienne à la Vierge' },
};

/** Ordre des nocturnes. */
const NOCTURNES = ['Premier nocturne', 'Deuxième nocturne', 'Troisième nocturne'] as const;

/** « Premier nocturne » ; « Nocturne » s'il est le seul. */
export const nameNocturne = (index: number, count: number): string =>
  count === 1 ? 'Nocturne' : (NOCTURNES[index] ?? 'Nocturne');

/** Nom français d'un titre que la base met dans une partie : « Lectio 4 ». `null` : l'app n'en a pas (« Te Deum »). */
export function nameTextTitle(latinTitle: string): string | null {
  const number = /^Lectio (\d+)$/.exec(latinTitle)?.[1];
  return number === undefined ? null : `Leçon ${number}`;
}

/** Étiquettes latines qui disent plus que la clé de leur partie. */
const TITLES_OF_LABELS: Readonly<Record<string, string>> = {
  'Versus (In loco Capituli)': 'À la place du capitule',
};

/** Étiquettes d'une heure écrite en entier dans le propre (2 novembre), quand l'app a leur nom français. */
const SPECIAL_TITLES: Readonly<Record<string, string>> = { Oratio: PART_WORDS.oration.title };

const CONFITEOR = '$Confiteor';

/** Vrai si une partie contient l'aveu des fautes : à Complies, les secondes prières du début. */
const hasConfiteor = ({ blocks }: Pick<HourPart, 'blocks'>): boolean =>
  blocks.some(({ items }) => items.some((item) => item.kind === 'text' && item.token === CONFITEOR));

function nameSpecialPart(title: string | null, hour: OfficeHour, isContinued: boolean): string {
  if (title === null) return isContinued ? `${nameHour(hour)} (suite)` : nameHour(hour);
  return SPECIAL_TITLES[title] ?? title;
}

/**
 * Titre d'une partie : son nom français, et l'étiquette latine de la base si elle en a une.
 * @param options.isContinued Vrai si une partie de même clé, sans étiquette elle non plus, l'a précédée (Prime du 2 novembre,
 * après le martyrologe).
 */
export function nameHourPart(
  part: Pick<HourPart, 'key' | 'title' | 'blocks'>,
  hour: OfficeHour,
  { isContinued = false }: { readonly isContinued?: boolean } = {},
): Omit<PartTitle, 'signLegend'> {
  const { key, title: latinTitle } = part;
  if (key === 'special') {
    const title = nameSpecialPart(latinTitle, hour, isContinued);
    return { title, titleLanguage: title === latinTitle ? 'la' : 'fr', latinTitle };
  }
  const words =
    key === 'gospel-canticle' ? nameCanticleOfHour(hour) : (TITLES_OF_LABELS[latinTitle ?? ''] ?? null);
  const title = key === 'opening' && hasConfiteor(part) ? 'Examen et Confiteor' : PART_WORDS[key].title;
  return { title: words ?? title, titleLanguage: 'fr', latinTitle };
}

/** Mots de la feuille des parties pour une partie omise. */
export const OMITTED_WORDS = 'pas ce jour-là';

/** Ligne à la place d'une partie que ce jour ne dit pas. */
export const describeOmittedPart = (key: HourPartKey, hour: OfficeHour): string =>
  key === 'special' ? `Pas de ${nameHour(hour)} ce jour-là.` : `${PART_WORDS[key].absence} ce jour-là.`;
