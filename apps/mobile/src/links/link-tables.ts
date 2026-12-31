/**
 * Tables de renvois de la base des livres (`links/…`, `@vigilia/content-schema`) : des adresses, calculées à la construction. Elles
 * peuvent manquer, comme les livres : il n'y a alors aucun renvoi. Pur.
 */
import type {
  BibleLinksDocument,
  BookLinksDocument,
  CatenaLinksDocument,
  MassLinksDocument,
} from '@vigilia/content-schema';
import type { BookId, Library } from '../library/library-types.ts';
import { isRecord } from '../preferences/stored-json.ts';

type Documents = Pick<Library, 'readDocument'> | null;

function read<Table>(library: Documents, name: string): Table | null {
  const document = library?.readDocument(name) ?? null;
  return isRecord(document) ? (document as Table) : null;
}

/** Références écrites dans un chapitre d'un livre, et le passage qu'il commente. */
export const readBookLinks = (library: Documents, book: string, chapter: string): BookLinksDocument | null =>
  read(library, `links/book/${book}/${chapter}`);

/** Livres qui citent ou commentent un chapitre de la Bible. Numéros de la Vulgate. */
export const readBibleLinks = (
  library: Documents,
  book: BookId,
  chapter: number,
): BibleLinksDocument | null => read(library, `links/bible/${book}/${chapter}`);

/** Messes où un chapitre de la Bible est lu ou chanté. Numéros de la Vulgate. */
export const readMassLinks = (library: Documents, book: BookId, chapter: number): MassLinksDocument | null =>
  read(library, `links/mass/${book}/${chapter}`);

/** Œuvres que nomment les extraits d'un chapitre de la Chaîne d'or. */
export const readCatenaLinks = (
  library: Documents,
  gospel: BookId,
  chapter: number,
): CatenaLinksDocument | null => read(library, `links/catena/${gospel}/${chapter}`);
