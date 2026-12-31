/**
 * Œuvre nommée sous un extrait de la Chaîne d'or : « Cité de Dieu, 20, 21. ». Seulement si le nom de l'œuvre y est, sous le nom de son
 * auteur ; un nom d'auteur seul, ou « comme précéd. », ne donne rien. Pur.
 */
import { readRoman } from '@vigilia/text-markup';

export type NamedWork = {
  /** Livre de l'app. */
  readonly book: string;
  /** « 20.21 » : livre et chapitre écrits ; `null` : l'œuvre seule. */
  readonly chapter: string | null;
};

type KnownWork = {
  readonly author: string;
  readonly name: RegExp;
  readonly book: string;
  /** `single` : une suite d'homélies, un seul nombre. */
  readonly numbering: 'book-and-chapter' | 'single';
};

const WORKS: readonly KnownWork[] = [
  {
    ...{ author: 'Saint Augustin', name: /^(?:de la )?cité de Dieu\b/iu, book: 'cite-de-dieu' },
    numbering: 'book-and-chapter',
  },
  {
    ...{
      author: 'Saint Augustin',
      name: /^(?:liv\. \d+ )?de la Trin(?:ité|it\.|\.)/iu,
      book: 'de-la-trinite',
    },
    numbering: 'book-and-chapter',
  },
  {
    ...{ author: 'Saint Augustin', name: /^Confess\./iu, book: 'confessions' },
    numbering: 'book-and-chapter',
  },
  {
    ...{ author: 'Saint Jean Chrysostome', book: 'homelies-sur-matthieu' },
    ...{
      name: /^hom[ée]?l?\.? (?:\d+|[IVXLC]+)[.,]? sur (?:S\. |Saint )?Matth(?:ieu|\.)?$/iu,
      numbering: 'single',
    },
  },
  {
    ...{ author: 'Saint Basile', book: 'hexaemeron', numbering: 'single' },
    name: /^hom[ée]?l?\.? \d+ sur l’hexam(?:er)?\.$/iu,
  },
  {
    ...{ author: 'Saint Cyprien', name: /^de l’unité de l’Église\.?$/iu, book: 'cyprien-unite' },
    numbering: 'single',
  },
  {
    ...{ author: 'Saint Grégoire le Grand', name: /^Dialog\./iu, book: 'dialogues' },
    numbering: 'book-and-chapter',
  },
];

const readNumber = (text: string): number | null => (/^\d/u.test(text) ? Number(text) : readRoman(text));

/** « 20, 21 », « liv. 20, chap. 9 », « liv. IX, chap. 20 ». Un seul nombre peut être le livre ou le chapitre : il ne se lit pas. */
function readBookAndChapter(work: string): string | null {
  const found =
    /(?:^|\D)(?:liv\. )?(\d+|[IVXLC]+), (?:chap\. )?(\d+)(?:[-.]?\d*)?(?: et \d+)?\.?$/u.exec(work) ??
    /^liv\. (\d+) .*, chap\. (\d+)(?: et \d+)?\.?$/iu.exec(work);
  const [book, chapter] = [readNumber(found?.[1] ?? ''), Number(found?.[2] ?? NaN)];
  return found === null || book === null ? null : `${book}.${chapter}`;
}

function readSingle(work: string): string | null {
  const number = readNumber(/(\d+|[IVXLC]+)/u.exec(work)?.[1] ?? '');
  return number === null || number === 0 ? null : `1.${number}`;
}

/** @returns `null` : aucune œuvre de l'app n'est nommée. */
export function readNamedWork(author: string, work: string): NamedWork | null {
  const known = WORKS.find((one) => one.author === author && one.name.test(work.trim()));
  if (known === undefined) return null;
  const read = known.numbering === 'single' ? readSingle : readBookAndChapter;
  return { book: known.book, chapter: read(work.trim()) };
}
