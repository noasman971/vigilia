/** Commentateurs de la Bible : lequel s'ouvre, et le verset qu'un commentaire explique. Pur. */
import { COMMENTATORS, type Commentator } from '../../companion/diary.ts';
import type { CommentaryBook, CommentaryChapter } from '../../companion/texts.ts';
import type { BibleId, BookId, Library } from '../../library/library-types.ts';
import { isRecord } from '../../preferences/stored-json.ts';
import { matchChapter } from './chapter-match.ts';
import type { Reading, Shelf } from './shelf.ts';

export type CommentatorWords = {
  readonly name: string;
  /** « Par l'abbé Fillion ». */
  readonly by: string;
  /** Sujet d'une phrase : « L'abbé Fillion », « La Chaîne d'or ». */
  readonly subject: string;
  readonly isPlural?: boolean;
  readonly detail: string;
};

export const COMMENTATOR_WORDS: Readonly<Record<Commentator, CommentatorWords>> = {
  fillion: {
    name: 'Fillion',
    by: 'l’abbé Fillion',
    subject: 'L’abbé Fillion',
    detail: 'Verset par verset, sur toute la Bible',
  },
  tours: {
    name: 'Bourassé et Janvier',
    by: 'Bourassé et Janvier',
    subject: 'Bourassé et Janvier',
    isPlural: true,
    detail: 'Notes courtes et simples, Tours, 1866',
  },
  crampon: {
    name: 'Crampon',
    by: 'le chanoine Crampon',
    subject: 'Le chanoine Crampon',
    detail: 'Verset par verset, d’après l’hébreu et le grec, 1894',
  },
  vigouroux: {
    name: 'Vigouroux',
    by: 'l’abbé Vigouroux',
    subject: 'L’abbé Vigouroux',
    detail: 'Édition de 1905, d’après Wikisource, CC BY-SA 4.0',
  },
  peres: {
    name: 'Les Pères',
    by: 'saint Thomas d’Aquin',
    subject: 'La Chaîne d’or',
    detail: 'Sur les quatre Évangiles : la Chaîne d’or, réunie par saint Thomas',
  },
};

const GOSPELS: ReadonlySet<BookId> = new Set(['mt', 'mc', 'lc', 'jn']);
export const isGospel = (book: BookId): boolean => GOSPELS.has(book);

/** Fillion et les Pères expliquent plusieurs versets d'un coup ; les autres, un verset à la fois. */
export const isContinuous = (commentator: Commentator): boolean =>
  commentator === 'fillion' || commentator === 'peres';

/** Commentateurs d'un livre, tels que la feuille les range : dans un évangile, les Pères d'abord. */
const rankCommentators = (book: BookId): readonly Commentator[] => {
  const others = COMMENTATORS.filter((name) => name !== 'peres');
  return isGospel(book) ? ['peres', ...others] : others;
};

/** Commentateur du réglage, s'il parle de ce livre : les Pères ne commentent que les Évangiles. */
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
  /** `null` : aucun chapitre de ce commentaire ne répond à celui qu'on lit (`findCommentaryChapter`). */
  chapter: number | null,
): CommentaryChapter | null {
  const document =
    chapter === null ? null : (library?.readDocument(`commentary/${commentator}/${book}/${chapter}`) ?? null);
  return isRecord(document) ? (document as CommentaryChapter) : null;
}

/** Bible dont chaque commentaire suit les numéros. La Chaîne d'or suit la Vulgate. */
const COMMENTED_BIBLES: Readonly<Record<Commentator, BibleId>> = {
  fillion: 'fillion',
  tours: 'tours',
  crampon: 'crampon-1894',
  vigouroux: 'glaire',
  peres: 'vulgate',
};

/** Chapitre qu'on lit, au numéro de sa Bible. Sans elle, les numéros sont ceux de la Vulgate. */
export type CommentedPlace = { readonly bible?: BibleId; readonly book: BookId; readonly chapter: number };

/** Bible aux numéros d'un commentaire : la sienne ; si elle manque, la première aux numéros de la Vulgate. */
function findCommentedBible({ all }: Shelf, commentator: Commentator, book: BookId): Reading | null {
  const readable = all.filter((reading) => reading.countChapters(book) > 0);
  const own = readable.find(({ bible }) => bible.id === COMMENTED_BIBLES[commentator]);
  return own ?? readable.find(({ bible }) => bible.psalmNumbering === 'vulgate') ?? null;
}

/**
 * Chapitre d'un commentaire qui répond verset à verset à celui qu'on lit : le psaume 23 de l'hébreu est commenté au psaume
 * 22. `null` : rien n'en est sûr, et aucune icône ne se montre, plutôt que celle d'un autre verset.
 */
export function findCommentaryChapter(
  shelf: Shelf | null,
  commentator: Commentator,
  { bible, book, chapter }: CommentedPlace,
): number | null {
  const reading = bible === undefined ? null : (shelf?.find(bible) ?? null);
  if (shelf === null || reading === null) return chapter;
  const commented = findCommentedBible(shelf, commentator, book);
  if (commented === null) return null;
  if (commented === reading) return chapter;
  const { chapters, isVerseByVerse } = matchChapter(reading, commented, book, chapter);
  return isVerseByVerse ? (chapters[0] ?? null) : null;
}

/** Vrai si la bibliothèque a des commentaires. */
export const hasCommentaries = (library: Library | null): boolean =>
  COMMENTATORS.some((commentator) => readCommentaryBook(library, commentator, 'jn') !== null);

/** Commentateurs que cette bibliothèque a sur un livre. */
export const listCommentators = (library: Library | null, book: BookId): readonly Commentator[] =>
  rankCommentators(book).filter((commentator) => readCommentaryBook(library, commentator, book) !== null);

/**
 * Commentateur que l'icône d'un verset ouvre : dans un évangile les Pères, quel que soit le réglage ; ailleurs celui du
 * réglage. S'il manque à la bibliothèque, le premier qu'elle a ; `null` : aucun ne parle de ce livre.
 */
export function chooseOpened(
  library: Library | null,
  chosen: Commentator | null,
  book: BookId,
): Commentator | null {
  const wanted = isGospel(book) ? 'peres' : chooseCommentator(chosen, book);
  const isPresent = (commentator: Commentator) => readCommentaryBook(library, commentator, book) !== null;
  return [wanted, ...rankCommentators(book)].find(isPresent) ?? null;
}

/** Auteur de l'introduction d'un livre : celui du réglage, sinon celui que l'icône ouvre ; `null` : aucune. */
export function chooseIntroducer(
  library: Library | null,
  chosen: Commentator | null,
  book: BookId,
): Commentator | null {
  const hasIntroduction = (commentator: Commentator) => {
    const own = readCommentaryBook(library, commentator, book);
    // Un livre sans introduction de Fillion ouvre celle de sa partie de la Bible.
    return own !== null && (commentator === 'fillion' || own.introduction.length > 0);
  };
  const opened = chooseOpened(library, chosen, book);
  const candidates = [chooseCommentator(chosen, book), ...(opened === null ? [] : [opened])];
  return candidates.find(hasIntroduction) ?? null;
}

/** Commentateur nommé dans une adresse ; `null` : aucun, ou un nom inconnu. */
export const readCommentatorName = (name: string | undefined): Commentator | null =>
  COMMENTATORS.find((commentator) => commentator === name) ?? null;

/** Versets sous lesquels un commentaire est écrit, dans l'ordre. */
export const listCommentedVerses = (chapter: CommentaryChapter | null): readonly number[] =>
  Object.keys(chapter ?? {})
    .map(Number)
    .sort((one, other) => one - other);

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
  const numbers = listCommentedVerses(chapter);
  const index = numbers.findLastIndex((number) => number <= verse);
  const at = numbers[index];
  const flows = isContinuous(commentator);
  const following = numbers[index + 1];
  const first = at !== undefined && flows ? at : verse;
  // Sans aucune note, il n'y a pas de passage : le verset seul.
  const last = flows && numbers.length > 0 ? (following === undefined ? lastVerse : following - 1) : verse;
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
