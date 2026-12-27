/** Commentateurs de la Bible, et le verset qu'un commentaire explique. Pur. */
import type { Commentator } from '../../companion/diary.ts';
import type { CommentaryBook, CommentaryChapter } from '../../companion/texts.ts';
import type { BookId, Library } from '../../library/library-types.ts';
import { isRecord } from '../../preferences/stored-json.ts';

export type CommentatorWords = {
  readonly name: string;
  /** « Par l'abbé Fillion ». */
  readonly by: string;
  readonly detail: string;
};

export const COMMENTATOR_WORDS: Readonly<Record<Commentator, CommentatorWords>> = {
  fillion: { name: 'Fillion', by: 'l’abbé Fillion', detail: 'Verset par verset, sur toute la Bible' },
  tours: {
    name: 'Bourassé et Janvier',
    by: 'Bourassé et Janvier',
    detail: 'Notes courtes et simples, Tours, 1866',
  },
  crampon: {
    name: 'Crampon',
    by: 'le chanoine Crampon',
    detail: 'Verset par verset, d’après l’hébreu et le grec, 1894',
  },
  vigouroux: {
    name: 'Vigouroux',
    by: 'l’abbé Vigouroux',
    detail: 'Édition de 1905, d’après Wikisource, CC BY-SA 4.0',
  },
  peres: {
    name: 'Les Pères',
    by: 'saint Thomas d’Aquin',
    detail: 'Sur les quatre Évangiles : la Chaîne d’or, réunie par saint Thomas',
  },
};

const GOSPELS: ReadonlySet<BookId> = new Set(['mt', 'mc', 'lc', 'jn']);
export const isGospel = (book: BookId): boolean => GOSPELS.has(book);

/** Fillion et les Pères expliquent plusieurs versets d'un coup ; les autres, un verset à la fois. */
const isContinuous = (commentator: Commentator): boolean =>
  commentator === 'fillion' || commentator === 'peres';

/** Commentateur qui parle de ce livre : les Pères ne commentent que les Évangiles. */
export const chooseCommentator = (chosen: Commentator | null, book: BookId): Commentator =>
  chosen === null || (chosen === 'peres' && !isGospel(book)) ? 'fillion' : chosen;

export function readCommentaryBook(
  library: Library | null,
  commentator: Commentator,
  book: BookId,
): CommentaryBook | null {
  const document = library?.readDocument(`commentary/${commentator}/${book}`) ?? null;
  return isRecord(document) ? (document as CommentaryBook) : null;
}

export function readCommentaryChapter(
  library: Library | null,
  commentator: Commentator,
  book: BookId,
  chapter: number,
): CommentaryChapter | null {
  const document = library?.readDocument(`commentary/${commentator}/${book}/${chapter}`) ?? null;
  return isRecord(document) ? (document as CommentaryChapter) : null;
}

/** Vrai si la bibliothèque a des commentaires. */
export const hasCommentaries = (library: Library | null): boolean =>
  library !== null && readCommentaryBook(library, 'fillion', 'jn') !== null;

export type CommentaryPassage = {
  /** Versets expliqués. */
  readonly first: number;
  readonly last: number;
  /** Verset sous lequel la note est écrite ; `null` : rien sur ce verset. */
  readonly at: number | null;
  readonly previous: number | null;
  readonly next: number | null;
};

/** Note qui explique un verset, et ses voisines. */
export function findPassage(
  chapter: CommentaryChapter | null,
  commentator: Commentator,
  verse: number,
  lastVerse: number,
): CommentaryPassage {
  const numbers = Object.keys(chapter ?? {})
    .map(Number)
    .sort((one, other) => one - other);
  const index = numbers.findLastIndex((number) => number <= verse);
  const at = numbers[index];
  const flows = isContinuous(commentator);
  const following = numbers[index + 1];
  const first = at !== undefined && flows ? at : verse;
  const last = flows ? (following === undefined ? lastVerse : following - 1) : verse;
  return {
    first,
    last: Math.max(first, last),
    at: at !== undefined && (flows || at === verse) ? at : null,
    previous: numbers.findLast((number) => number < first) ?? null,
    next: numbers.find((number) => number > first) ?? null,
  };
}

/** Introductions générales qui concernent un livre, de la plus proche à la plus large. */
export function listGeneralIntroductions(book: BookId, books: readonly BookId[]): readonly string[] {
  const index = books.indexOf(book);
  const isBetween = (first: BookId, last: BookId) =>
    index >= books.indexOf(first) && index <= books.indexOf(last);
  const own = [
    isBetween('gn', 'dt') && 'pe',
    (isBetween('jos', 'est') || isBetween('1m', '2m')) && 'hi',
    isBetween('jb', 'si') && 'po',
    isBetween('is', 'ml') && 'pr',
    isBetween('mt', 'jn') && 'ev',
    isBetween('rm', 'he') && 'pa',
    isBetween('jc', 'jude') && 'ca',
  ].filter((name): name is string => name !== false);
  return [...own.slice(0, 1), index >= books.indexOf('mt') ? 'nt' : 'at', 'ge', 'av', 'ta', 'vi', 'le'];
}
