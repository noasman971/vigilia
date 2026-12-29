/** Référence tapée dans la recherche : « Jn 3, 16 », « Ps 22 », « 1 Co 13 », « Genèse 1 ». Pur. */
import type { Book, BookId } from '../../library/library-types.ts';
import { listWords } from '../../search/query.ts';
import { PSALMS, type Reading } from './shelf.ts';

/** Passage trouvé, aux numéros de la Bible qu'on lit. */
export type FoundPassage = { readonly book: Book; readonly chapter: number; readonly verse: number | null };

export type ReferenceRequest = {
  readonly passages: readonly FoundPassage[];
  /** Vrai : un livre et un chapitre sont écrits ; ce n'est pas un mot à chercher. */
  readonly isReference: boolean;
};

const NOTHING: ReferenceRequest = { passages: [], isReference: false };

/** Autres noms des livres : celui de la liste, celui de la Vulgate et l'abréviation se lisent déjà. */
const OTHER_NAMES: Readonly<Record<BookId, readonly string[]>> = {
  ps: ['psaume', 'psalm', 'psalmus'],
  si: ['siracide'],
  qo: ['qohelet'],
  lm: ['lamentation'],
  ac: ['actes'],
  ct: ['cantique'],
};

const MAX_PASSAGES = 5;
/** Une lettre commence trop de livres. */
const MINIMUM_PREFIX = 2;
const ROMAN_NUMBERS: Readonly<Record<string, string>> = { i: '1', ii: '2', iii: '3', iv: '4' };

/** Nom replié, sans espace : « 1 Co » et « 1co » ; « I Regum » et « 1 regum ». « Saint », « Ad » et « Secundum » tombent. */
function foldName(words: readonly string[]): string {
  const [first = '', ...others] = words.filter((word) => !['saint', 'st', 'ad', 'secundum'].includes(word));
  return [others.length === 0 ? first : (ROMAN_NUMBERS[first] ?? first), ...others].join('');
}

/** Noms qui désignent un livre ; l'autre nom, entre parenthèses, à part. */
function listNames(book: Book) {
  const [name = '', other = ''] = book.name.split(/[()]/);
  const main = [name, book.latinName, ...(OTHER_NAMES[book.id] ?? [])];
  return {
    id: foldName(listWords(book.id)),
    main: main.map((text) => foldName(listWords(text))),
    other: foldName(listWords(other)),
  };
}

/** Livres qu'un nom désigne : lui-même, puis un autre nom ; à défaut, ceux qu'il commence. */
function findBooks(books: readonly Book[], typed: string): readonly Book[] {
  const named = books.map((book) => ({ book, names: listNames(book) }));
  const exact = named.filter(({ names }) => names.id === typed || names.main.includes(typed));
  const others = named.filter(({ names }) => names.other !== '' && names.other === typed);
  const found =
    exact.length + others.length > 0 || typed.length < MINIMUM_PREFIX
      ? [...exact, ...others]
      : named.filter(({ names }) => [...names.main, names.other].some((name) => name.startsWith(typed)));
  return [...new Set(found.map(({ book }) => book))];
}

/** Chapitre et verset qui existent dans cette Bible, ou le chapitre seul ; `null` si le chapitre n'existe pas. */
function placeIn(reading: Reading, book: Book, chapter: number, verse: number | null): FoundPassage | null {
  const count = reading.countChapters(book.id);
  // « Jude 5 » : ce livre n'a qu'un chapitre, le nombre est un verset.
  if (count === 1 && chapter > 1 && verse === null) return placeIn(reading, book, 1, chapter);
  if (chapter < 1 || chapter > count) return null;
  // Un verset manque parfois au milieu d'un chapitre : son numéro ne se propose pas.
  const hasVerse = reading.readChapter(book.id, chapter).some(({ number }) => number === verse);
  return { book, chapter, verse: hasVerse ? verse : null };
}

const REFERENCE_PATTERN = /^(\d? ?\p{L}[\p{L} ]*?) (\d{1,3})(?: (\d{1,3}))?(?: \d{1,3})*$/u;
const PSALM_PATTERN = /^(\d{1,3})(?: (\d{1,3}))?$/;

const toNumber = (digits: string | undefined): number | null =>
  digits === undefined ? null : Number(digits);

/** Lit une référence. Un nombre seul est un psaume ; un nom de livre seul s'ouvre au premier chapitre. */
export function readReferenceRequest(typed: string, reading: Reading): ReferenceRequest {
  const text = listWords(typed)
    .join(' ')
    .replace(/(\p{L})(\d)/gu, '$1 $2');
  const [, psalm, psalmVerse] = PSALM_PATTERN.exec(text) ?? [];
  const [, name = '', chapter, verse] = REFERENCE_PATTERN.exec(text) ?? [];
  if (psalm !== undefined) {
    const book = reading.books.find(({ id }) => id === PSALMS);
    const found = book && placeIn(reading, book, Number(psalm), toNumber(psalmVerse));
    return { passages: found ? [found] : [], isReference: true };
  }
  if (chapter !== undefined) {
    const books = findBooks(reading.books, foldName(name.split(' ')));
    const passages = books.flatMap((book) => placeIn(reading, book, Number(chapter), toNumber(verse)) ?? []);
    return { passages: passages.slice(0, MAX_PASSAGES), isReference: books.length > 0 };
  }
  // Un nom seul peut aussi être un mot du texte : les deux réponses se montrent.
  const alone = foldName(text.split(' '));
  const books = reading.books.filter((book) => {
    const { main, other } = listNames(book);
    return alone !== '' && (main.includes(alone) || other === alone);
  });
  if (books.length === 0) return NOTHING;
  return { passages: books.flatMap((book) => placeIn(reading, book, 1, null) ?? []), isReference: false };
}
