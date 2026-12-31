/**
 * Renvois d'un chapitre de la Bible qu'on lit. Les tables suivent les numéros de la Vulgate ; la Bible ouverte, pas toujours : tout
 * passe par `chapter-match.ts`. Pur.
 */
import type { MassLinkPart } from '@vigilia/content-schema';
import type { BookId, Library } from '../library/library-types.ts';
import { findAnswer, listAnsweringChapters } from '../screens/bible/chapter-match.ts';
import type { Reading, Shelf } from '../screens/bible/shelf.ts';
import { readBibleLinks, readMassLinks } from './link-tables.ts';

type Documents = Pick<Library, 'readDocument'> | null;
type ShownChapter = {
  readonly reading: Reading;
  readonly book: { readonly id: BookId };
  readonly chapter: number;
};

/** Versets, aux numéros de la Bible ouverte ; vide : le chapitre entier. */
export type ShownVerses = readonly number[];

/** Passage d'un livre qui cite le chapitre. */
export type CitingPlace = {
  readonly book: string;
  readonly chapter: string;
  readonly line: number;
  readonly start: number;
  readonly verses: ShownVerses;
};

/** Homélie, ou autre chapitre d'un livre, sur le chapitre qu'on lit. */
export type CommentingPlace = { readonly book: string; readonly chapter: string };

export type FathersOnChapter = {
  readonly comments: readonly CommentingPlace[];
  /** Dans l'ordre des versets. */
  readonly citations: readonly CitingPlace[];
};

/** Un formulaire de la messe, et ce qu'il prend à ce chapitre. */
export type MassOnChapter = {
  readonly file: string;
  readonly parts: readonly { readonly part: MassLinkPart; readonly verses: ShownVerses }[];
};

/** Bible aux numéros de la Vulgate, à laquelle les tables se rapportent ; `null` : aucune n'a ce livre. */
const findVulgate = ({ all }: Shelf, book: BookId): Reading | null =>
  all.find(({ bible, countChapters }) => bible.psalmNumbering === 'vulgate' && countChapters(book) > 0) ??
  null;

type ChapterSource = {
  /** Chapitre de la Vulgate. */
  readonly chapter: number;
  /** Versets à la Vulgate, dits aux numéros de la Bible ouverte ; `null` : ils y sont dans un autre chapitre. */
  readonly show: (first: number | null, last: number | null) => ShownVerses | null;
};

const listBetween = (first: number, last: number): readonly number[] =>
  Array.from({ length: Math.max(0, last - first) + 1 }, (_, index) => first + index);

/** Chapitres de la Vulgate qui répondent à celui qu'on lit : deux, parfois (psaume 9). */
function listSources(shelf: Shelf, { reading, book, chapter }: ShownChapter): readonly ChapterSource[] {
  if (reading.bible.psalmNumbering === 'vulgate') {
    const show = (first: number | null, last: number | null) =>
      first === null ? [] : listBetween(first, last ?? first);
    return [{ chapter, show }];
  }
  const vulgate = findVulgate(shelf, book.id);
  if (vulgate === null) return [];
  return listAnsweringChapters(reading.bible, vulgate, book.id, chapter).map((number) => ({
    chapter: number,
    show: (first, last) => {
      if (first === null) return [];
      const shown = listBetween(first, last ?? first).flatMap((verse) => {
        const answer = findAnswer(vulgate, reading, book.id, number, verse);
        return answer?.chapter === chapter ? [answer.verse ?? 1] : [];
      });
      return shown.length === 0 ? null : shown;
    },
  }));
}

/** Livres qui citent ou commentent ce chapitre. */
export function listFathersOnChapter(
  library: Documents,
  shelf: Shelf,
  shown: ShownChapter,
): FathersOnChapter {
  const tables = listSources(shelf, shown).flatMap((source) => {
    const table = readBibleLinks(library, shown.book.id, source.chapter);
    return table === null ? [] : [{ ...table, show: source.show }];
  });
  const comments = tables.flatMap((table) => table.comments.map(([book, chapter]) => ({ book, chapter })));
  const citations = tables.flatMap((table) =>
    table.citations.flatMap(([book, chapter, line, start, verse, last]): CitingPlace[] => {
      const verses = table.show(verse, last);
      return verses === null ? [] : [{ book, chapter, line, start, verses }];
    }),
  );
  // Le tri est stable : pour un même verset, l'ordre des livres reste.
  return {
    comments,
    citations: citations.sort((one, other) => (one.verses[0] ?? 0) - (other.verses[0] ?? 0)),
  };
}

/** Messes où ce chapitre est lu ou chanté, sans date. */
export function listMassesOnChapter(
  library: Documents,
  shelf: Shelf,
  shown: ShownChapter,
): readonly MassOnChapter[] {
  const masses = new Map<string, { part: MassLinkPart; verses: ShownVerses }[]>();
  for (const { chapter, show } of listSources(shelf, shown)) {
    for (const [file, part, verse, last] of readMassLinks(library, shown.book.id, chapter)?.readings ?? []) {
      const verses = show(verse, last);
      if (verses === null) continue;
      const parts = masses.get(file) ?? [];
      masses.set(file, parts);
      const same = parts.find((other) => other.part === part);
      if (same === undefined) parts.push({ part, verses });
      else same.verses = [...same.verses, ...verses];
    }
  }
  return [...masses].map(([file, parts]) => ({ file, parts }));
}
