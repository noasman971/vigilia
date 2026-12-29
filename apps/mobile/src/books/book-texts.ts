/** Livres de la bibliothèque : leur liste, leur table, leurs chapitres. Ils peuvent manquer : l'écran le dit alors. Pur. */
import type {
  BookChapterDocument,
  BookChapterEntry,
  BookDocument,
  BookLine,
  BookPart,
  BookSummary,
} from '@vigilia/content-schema';
import type { Library } from '../library/library-types.ts';
import { isRecord } from '../preferences/stored-json.ts';

type Documents = Pick<Library, 'readDocument'> | null;

export type ListedBook = BookSummary & { readonly id: string };

/** Document de cette bibliothèque, s'il a la clé attendue. */
function read<Document>(library: Documents, name: string, key: string): Document | null {
  const document = library?.readDocument(name) ?? null;
  return isRecord(document) && key in document ? (document as Document) : null;
}

export function listBooks(library: Documents): readonly ListedBook[] {
  const books = library?.readDocument('books') ?? null;
  if (!isRecord(books)) return [];
  return Object.entries(books as Readonly<Record<string, BookSummary>>).map(([id, book]) => ({
    id,
    ...book,
  }));
}

/** « Thomas a Kempis, traduit par Félicité de Lamennais ». */
export const nameHands = ({ author, translator }: BookSummary): string =>
  translator === null ? author : `${author}, traduit par ${translator}`;

export const readBook = (library: Documents, id: string): BookDocument | null =>
  read(library, `book/${id}`, 'parts');

export const readChapterLines = (
  library: Documents,
  id: string,
  chapter: string,
): readonly BookLine[] | null =>
  read<BookChapterDocument>(library, `book/${id}/${chapter}`, 'lines')?.lines ?? null;

/** Ce que dit la fiche de sa source. */
export type BookRights = {
  readonly license: string;
  /** Ce qui reste à vérifier avant de publier ; `null` : rien. */
  readonly toProve: string | null;
};

export function readBookRights(library: Documents, id: string): BookRights | null {
  const sources = library?.readDocument('sources');
  if (!Array.isArray(sources)) return null;
  const source: unknown = sources.find(
    (one: unknown) => isRecord(one) && Array.isArray(one.documents) && one.documents.includes(`book/${id}`),
  );
  if (!isRecord(source) || typeof source.license !== 'string') return null;
  return { license: source.license, toProve: typeof source.toProve === 'string' ? source.toProve : null };
}

export type FoundChapter = {
  readonly part: BookPart;
  readonly entry: BookChapterEntry;
  /** Chapitre d'avant et d'après, d'une partie à l'autre ; `null` au bord du livre. */
  readonly previous: string | null;
  readonly next: string | null;
};

export function findChapter({ parts }: BookDocument, id: string): FoundChapter | null {
  const places = parts.flatMap((part) => part.chapters.map((entry) => ({ part, entry })));
  const rank = places.findIndex(({ entry }) => entry.id === id);
  const place = places[rank];
  if (place === undefined) return null;
  return {
    ...place,
    previous: places[rank - 1]?.entry.id ?? null,
    next: places[rank + 1]?.entry.id ?? null,
  };
}

/** Un titre au milieu d'une phrase de l'app perd son point final. */
const dropFinalPeriod = (title: string): string => title.replace(/\.$/u, '');

/** « Livre premier, chapitre II » ; `null` : ce chapitre n'est pas dans ce livre. */
export function nameChapter(book: BookDocument, id: string): string | null {
  const found = findChapter(book, id);
  if (found === null) return null;
  const { part, entry } = found;
  const own = entry.number === null ? dropFinalPeriod(entry.title) : `chapitre ${entry.number}`;
  return `${part.name}, ${own}`;
}
