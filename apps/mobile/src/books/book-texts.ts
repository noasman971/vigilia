/** Livres de la bibliothèque : leur liste, leur table, leurs chapitres. Ils peuvent manquer : l'écran le dit alors. Pur. */
import type {
  BookChapterDocument,
  BookChapterEntry,
  BookDocument,
  BookLine,
  BookMisprint,
  BookPart,
  BookSummary,
  BookUnit,
  ChurchFather,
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

export type ListedFather = ChurchFather & { readonly books: readonly ListedBook[] };

/** Pères de l'Église, du plus ancien au plus récent, chacun avec ses livres ; les autres livres n'y sont pas. */
export function listFathers(books: readonly ListedBook[]): readonly ListedFather[] {
  const fathers = new Map<string, ListedFather>();
  for (const book of books) {
    if (book.father === undefined) continue;
    const { name } = book.father;
    fathers.set(name, { ...book.father, books: [...(fathers.get(name)?.books ?? []), book] });
  }
  return [...fathers.values()].sort(
    (one, other) => one.death - other.death || one.name.localeCompare(other.name),
  );
}

/** Livre de l'Église ancienne : d'un Père, ou d'un auteur inconnu. L'écran « Pères de l'Église » le montre, et lui seul. */
export const isAncient = ({ father, ancient }: BookSummary): boolean =>
  father !== undefined || ancient !== undefined;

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

/**
 * Texte d'un alinéa tel qu'à l'écran, sans les marques d'italique ⟦ ⟧ : les places d'un passage s'y comptent. `null` pour une
 * phrase de Vigilia (`missing`) : elle n'est pas du livre.
 */
export function readLineText(line: unknown): string | null {
  const text = isRecord(line) ? line.centered : line;
  if (typeof text !== 'string') return null;
  // Presque aucun alinéa n'a d'italique : le voir d'abord coûte moins que de chercher les deux marques dans tous.
  return text.includes('⟦') || text.includes('⟧') ? text.replace(/[⟦⟧]/gu, '') : text;
}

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

/**
 * Ce que la licence ou la source demande de dire avec un passage : « CC BY-SA 4.0 pour la transcription de Wikisource (…) ». Mots de
 * la fiche ; vide pour un texte du domaine public qui ne demande rien.
 */
export function readBookCredit(library: Documents, id: string): string {
  const license = readBookRights(library, id)?.license ?? '';
  const [terms = ''] = license.split(/[.;] Changé ici/u);
  if (/CC BY/u.test(terms)) return terms.replace(/(?: ;|\.) œuvre du domaine public/iu, '');
  return /indiquer la provenance/u.test(terms) ? 'Bibliothek der Kirchenväter, université de Fribourg' : '';
}

export type FoundChapter = {
  readonly part: BookPart;
  readonly entry: BookChapterEntry;
  /** Chapitre d'avant et d'après, d'une partie à l'autre ; `null` au bord du livre. */
  readonly previous: string | null;
  readonly next: string | null;
};

type BookPlaces = {
  readonly places: readonly Pick<FoundChapter, 'part' | 'entry'>[];
  /** Rang d'un chapitre dans tout le livre. */
  readonly ranks: ReadonlyMap<string, number>;
};
const PLACES = new WeakMap<BookDocument, BookPlaces>();

/** Chapitres d'un livre, dans l'ordre, relevés une fois : nommer tous ceux d'un long livre les relirait sinon autant de fois. */
function listPlaces(book: BookDocument): BookPlaces {
  const known = PLACES.get(book);
  if (known !== undefined) return known;
  const places = book.parts.flatMap((part) => part.chapters.map((entry) => ({ part, entry })));
  const ranks = new Map<string, number>();
  places.forEach(({ entry }, rank) => {
    if (!ranks.has(entry.id)) ranks.set(entry.id, rank);
  });
  const found = { places, ranks };
  PLACES.set(book, found);
  return found;
}

export function findChapter(book: BookDocument, id: string): FoundChapter | null {
  const { places, ranks } = listPlaces(book);
  const rank = ranks.get(id) ?? -1;
  const place = places[rank];
  if (place === undefined) return null;
  return {
    ...place,
    previous: places[rank - 1]?.entry.id ?? null,
    next: places[rank + 1]?.entry.id ?? null,
  };
}

/** Mots de l'app pour ce que le livre numérote. */
const UNITS: Readonly<
  Record<BookUnit, { readonly name: string; readonly next: string; readonly previous: string }>
> = {
  chapter: { name: 'chapitre', next: 'Chapitre suivant', previous: 'Chapitre précédent' },
  section: { name: 'partie', next: 'Partie suivante', previous: 'Partie précédente' },
  letter: { name: 'lettre', next: 'Lettre suivante', previous: 'Lettre précédente' },
  homily: { name: 'homélie', next: 'Homélie suivante', previous: 'Homélie précédente' },
  catechesis: { name: 'catéchèse', next: 'Catéchèse suivante', previous: 'Catéchèse précédente' },
};

/** « Chapitre II », « Partie 2 ». */
export function nameNumber({ unit = 'chapter' }: BookPart, number: string): string {
  const { name } = UNITS[unit];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${number}`;
}

/** Titre d'un chapitre dans la table ; ses premiers mots, « Le port est loin… », si le livre ne lui en donne pas. */
export const nameEntry = ({ title, start = '' }: BookChapterEntry): string => title || `${start}…`;

/** Au-delà, un titre est un résumé de plusieurs phrases, comme chez les vieux traducteurs : il se lit en petit. */
const LONGEST_TITLE = 120;
export const isSummaryTitle = (title: string): boolean => title.length > LONGEST_TITLE;

/** Ce que dit la touche qui mène à un chapitre de cette partie. */
export const nameNeighbour = (part: BookPart | undefined, side: 'next' | 'previous'): string =>
  UNITS[part?.unit ?? 'chapter'][side];

/** Un titre au milieu d'une phrase de l'app perd son point final. */
const dropFinalPeriod = (title: string): string => title.replace(/\.$/u, '');

/** Vrai pour une lettre qui s'ouvre sous son propre nom : l'écran ne le dit pas deux fois. */
export const repeatsPartName = ({ name }: BookPart, { title }: BookChapterEntry): boolean =>
  dropFinalPeriod(title) === name;

/** « Livre premier, chapitre II », « Lettre au port » ; `null` : ce chapitre n'est pas dans ce livre. */
export function nameChapter(book: BookDocument, id: string): string | null {
  const found = findChapter(book, id);
  if (found === null) return null;
  const { part, entry } = found;
  // Une lettre se nomme par son titre : « Lettres » ne dirait rien de plus.
  if (repeatsPartName(part, entry) || part.unit === 'letter') return dropFinalPeriod(entry.title);
  const own =
    entry.number === null
      ? dropFinalPeriod(entry.title)
      : `${UNITS[part.unit ?? 'chapter'].name} ${entry.number}`;
  return `${part.name}, ${own}`;
}

/** « La Cité de Dieu, Livre premier, chapitre II » : le livre, puis le chapitre ; le livre seul si le chapitre n'y est pas. */
export function nameInBook(book: BookDocument, id: string): string {
  const [name, own] = [nameChapter(book, id), findChapter(book, id)?.entry];
  if (name === null || own === undefined) return book.title;
  const [part, ...others] = book.parts;
  if (part === undefined || others.length > 0) return `${book.title}, ${name}`;
  // Un livre d'une seule partie : le nom de celle-ci redit le titre.
  const alone = name.startsWith(`${part.name}, `) ? name.slice(part.name.length + 2) : name;
  return alone === part.name ? book.title : `${book.title}, ${alone}`;
}

/** Nom d'un chapitre sur la touche qui y mène : son titre, ou son numéro si le titre est un résumé. `null` : il n'est pas dans ce livre. */
export function nameChapterButton(book: BookDocument, id: string): string | null {
  const entry = findChapter(book, id)?.entry;
  if (entry === undefined) return null;
  const isNamedByTitle = entry.title !== '' && (entry.number === null || !isSummaryTitle(entry.title));
  return isNamedByTitle ? entry.title : nameChapter(book, id);
}

/** Un guillemet entre guillemets ne se lirait pas : il se nomme. */
const QUOTE_MARKS: Readonly<Record<string, string>> = {
  '«': 'Un guillemet ouvrant',
  '»': 'Un guillemet fermant',
};
const quote = (words: string): string => QUOTE_MARKS[words] ?? `« ${words} »`;

/** « « vant », corrigé en « vent » », « « XII. », ajouté » : ce que la source a changé au livre imprimé. */
export function describeMisprint({ printed, shown }: BookMisprint): string {
  const [before, after] = [printed.trim(), shown.trim()];
  if (before === '') return `${quote(after)}, ajouté`;
  if (after === '') return `${quote(before)}, ôté`;
  return `${quote(before)}, corrigé en ${quote(after)}`;
}
