/**
 * Chapitres qui se répondent d'une Bible à l'autre. La Bible Crampon suit l'hébreu : ses psaumes, Joël et Malachie n'ont
 * pas les mêmes numéros, et bien des chapitres y sont coupés autrement. Deux versets ne se tiennent pour le même que si
 * les deux chapitres se répondent d'un bout à l'autre. Pur.
 */
import type { Bible, BibleId, BookId } from '../../library/library-types.ts';
import { convertPsalmNumber, type PsalmNumbering } from '../../library/psalm-numbers.ts';
import { PSALMS, type Reading, type Shelf } from './shelf.ts';

/** Chapitre d'une Bible, à son propre numéro. */
export type ChapterPlace = { readonly bible: BibleId; readonly book: BookId; readonly chapter: number };

/** Joël 2 et 3 de la Vulgate sont Joël 2, 3 et 4 de l'hébreu ; Malachie 3 et 4 y sont Malachie 3. */
const MOVED_CHAPTERS: Readonly<
  Record<BookId, Readonly<Record<PsalmNumbering, Readonly<Record<number, number>>>>>
> = {
  jl: { hebrew: { 3: 4 }, vulgate: { 3: 2, 4: 3 } },
  ml: { hebrew: { 4: 3 }, vulgate: {} },
};

/** Le même chapitre dans une autre Bible ; le premier, s'il y en a deux. */
export function convertChapter(
  book: BookId,
  chapter: number,
  from: PsalmNumbering,
  to: PsalmNumbering,
): number {
  if (from === to) return chapter;
  if (book === PSALMS) return convertPsalmNumber(chapter, from, to);
  return MOVED_CHAPTERS[book]?.[to][chapter] ?? chapter;
}

/**
 * Chapitres d'une autre Bible qui répondent à celui-ci, dans l'ordre : le psaume 9 de la Vulgate est les psaumes 9 et 10
 * de l'hébreu. Vide si cette Bible n'a pas ce livre.
 */
export function listAnsweringChapters(from: Bible, to: Reading, book: BookId, chapter: number) {
  const [here, there] = [from.psalmNumbering, to.bible.psalmNumbering];
  const count = to.countChapters(book);
  const nearby = Array.from({ length: 5 }, (_, index) => chapter - 2 + index);
  return nearby.filter(
    (other) =>
      other >= 1 &&
      other <= count &&
      (convertChapter(book, chapter, here, there) === other ||
        convertChapter(book, other, there, here) === chapter),
  );
}

/**
 * Chapitres de même longueur, coupés autrement au milieu entre la Vulgate et la Bible Crampon (mots des deux traductions
 * françaises comparés verset à verset, 26 décembre 2026). Numéros de la Vulgate.
 */
const UNEVEN_CHAPTERS: ReadonlySet<string> = new Set([
  ...[
    'ex 39',
    'nb 15',
    'nb 27',
    'ne 7',
    'ps 12',
    'ps 129',
    'ct 6',
    'si 6',
    'si 14',
    'si 35',
    'dn 14',
    'mi 5',
  ],
]);

/**
 * Chapitres de même longueur qu'une Bible coupe autrement que la Bible Fillion, elle aussi aux numéros de la Vulgate
 * (mots comparés verset à verset, 26 et 27 décembre 2026).
 */
const UNEVEN_BY_BIBLE: Readonly<Record<BibleId, ReadonlySet<string>>> = {
  tours: new Set(['jos 9', 'ac 8', '2th 2']),
  'crampon-1894': new Set([...['ex 39', 'nb 15', 'nb 27', 'nb 33', 'ps 12'], ...['1th 4', '2th 2']]),
  glaire: new Set(['ps 92']),
};

/** Ce qui se répond : à un chapitre entier, ou verset à verset. */
export type ChapterMatch = {
  readonly chapters: readonly number[];
  /** Vrai : le verset 3 de l'un est le verset 3 de l'autre. Il n'y a alors qu'un chapitre. */
  readonly isVerseByVerse: boolean;
};

const lastNumber = (reading: Reading, book: BookId, chapter: number): number =>
  reading.readChapter(book, chapter).at(-1)?.number ?? 0;

function answersVerseByVerse(from: Reading, to: Reading, book: BookId, chapter: number, other: number) {
  const isSameNumbering = from.bible.psalmNumbering === to.bible.psalmNumbering;
  const vulgateChapter = from.bible.psalmNumbering === 'vulgate' ? chapter : other;
  if (!isSameNumbering && UNEVEN_CHAPTERS.has(`${book} ${vulgateChapter}`)) return false;
  const isUneven = ({ bible }: Reading) => UNEVEN_BY_BIBLE[bible.id]?.has(`${book} ${chapter}`) === true;
  if (isUneven(from) || isUneven(to)) return false;
  const last = lastNumber(from, book, chapter);
  return last > 0 && last === lastNumber(to, book, other);
}

/** Cherche un chapitre dans une autre Bible. */
export function matchChapter(from: Reading, to: Reading, book: BookId, chapter: number): ChapterMatch {
  const chapters = listAnsweringChapters(from.bible, to, book, chapter);
  const [other] = chapters;
  if (other === undefined || chapters.length > 1) return { chapters, isVerseByVerse: false };
  const isOnlyOne = listAnsweringChapters(to.bible, from, book, other).length === 1;
  return {
    chapters,
    isVerseByVerse: isOnlyOne && answersVerseByVerse(from, to, book, chapter, other),
  };
}

/**
 * Endroit d'une autre Bible où reprendre la lecture : le même verset s'il se retrouve, sinon à peu près le même. Il sert
 * à ouvrir une page, jamais à poser une marque. `null` si cette Bible n'a pas ce livre.
 */
export function findAnswer(
  from: Reading,
  to: Reading,
  book: BookId,
  chapter: number,
  verse: number | null,
): { readonly chapter: number; readonly verse: number | null } | null {
  const chapters = listAnsweringChapters(from.bible, to, book, chapter);
  const [first] = chapters;
  if (first === undefined) return null;
  // Deux chapitres qui n'en font qu'un dans l'autre Bible : le second y commence après les versets du premier.
  const before = listAnsweringChapters(to.bible, from, book, first).filter((other) => other < chapter);
  const offset = before.reduce((sum, other) => sum + lastNumber(from, book, other), 0);
  let rest = (verse ?? 1) + offset;
  if (rest === 1) return { chapter: first, verse: null };
  for (const other of chapters.slice(0, -1)) {
    const last = lastNumber(to, book, other);
    if (rest <= last) return { chapter: other, verse: rest };
    rest -= last;
  }
  return { chapter: chapters.at(-1) ?? first, verse: rest };
}

/** Endroits où une marque vaut pour le chapitre qu'on lit. Le premier est ce chapitre : les marques neuves y vont. */
export type SamePlaces = {
  /** Pour un verset : les chapitres qui répondent verset à verset. */
  readonly verses: readonly [ChapterPlace, ...ChapterPlace[]];
  /** Pour un signet sur le chapitre entier. */
  readonly chapter: readonly [ChapterPlace, ...ChapterPlace[]];
};

/** @param marked Bibles où des marques de ce livre ont été posées : les autres ne se lisent pas. */
export function listSamePlaces(
  shelf: Shelf,
  reading: Reading,
  book: BookId,
  chapter: number,
  marked: ReadonlySet<BibleId>,
): SamePlaces {
  const here: ChapterPlace = { bible: reading.bible.id, book, chapter };
  const matches = shelf.all
    .filter(({ bible }) => bible.id !== here.bible && marked.has(bible.id))
    .map((other) => ({ other, match: matchChapter(reading, other, book, chapter) }));
  const list = (isWanted: (match: ChapterMatch) => boolean) =>
    matches.flatMap(({ other, match }) =>
      isWanted(match)
        ? match.chapters.map((number) => ({ bible: other.bible.id, book, chapter: number }))
        : [],
    );
  return {
    verses: [here, ...list(({ isVerseByVerse }) => isVerseByVerse)],
    chapter: [here, ...list(({ chapters }) => chapters.length === 1)],
  };
}
