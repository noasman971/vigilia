// Recherche dans les livres : les mêmes alinéas qu'une lecture mot à mot, les mêmes règles que la Bible, et rien de Vigilia.
import type { BookLine } from '@vigilia/content-schema';
import { describe, expect, it, vi } from 'vitest';
import { listBooks, readBook, readChapterLines, readLineText } from '../../src/books/book-texts.ts';
import {
  openSearchedBooks,
  prepareBookTitles,
  prepareBooks,
  searchBooks,
  searchBookTitles,
} from '../../src/books/search-books.ts';
import type { Library } from '../../src/library/library-types.ts';
import { answers, readSearchedWords } from '../../src/search/word-match.ts';
import { createBookLibrary } from './book-library.ts';
import { FATHER_DOCUMENTS } from './fantasy-book.ts';

/** Accents, ligatures, élisions, capitales, mots collés à un signe, italiques, et une phrase de l'app. */
const LINES: readonly BookLine[] = [
  'Noé vit son cœur s’émouvoir.',
  'L’œuvre d’Élie : « Lève-toi ! »',
  { centered: '⟦La sœur aînée⟧, naïve, reçoit l’âne.' },
  'Ne coupe pas le coq ; ÉCOUTE.',
  { missing: 'Il manque ici une grande baleine.' },
  'Il y a 144000 noix, et une ÎLE.',
  '[2] Où êtes-vous, ô forêt ? Çà et là.',
  'Aïeul haï, œil et Œdipe, æther, « jus » et Judée.',
  'Son ⟦cœur⟧ "simple" et sa barque.',
];
const count = 20;
const chapters = Array.from({ length: count }, (_, rank) => ({
  ...{ id: `1.${rank + 1}`, number: String(rank + 1), title: rank === 0 ? 'Du départ.' : '' },
  start: 'Encore la mer',
}));
const library = createBookLibrary({
  ...FATHER_DOCUMENTS,
  books: {
    ...(FATHER_DOCUMENTS.books as object),
    long: { title: 'Le Long Voyage', author: 'Un mousse', translator: null },
  },
  'book/long': {
    ...(FATHER_DOCUMENTS['book/bateau'] as object),
    ...{ title: 'Le Long Voyage', author: 'Un mousse', translator: null },
    parts: [{ name: 'Le Long Voyage', title: '', chapters }],
  },
  ...Object.fromEntries(
    chapters.map(({ id }, rank) => [`book/long/${id}`, { lines: LINES.slice(rank % LINES.length) }]),
  ),
});

const search = (typed: string, book: string | null = null) =>
  [...searchBooks({ books: openSearchedBooks(library), book }, readSearchedWords(typed, 'fr'))]
    .flat()
    .map((hit) => `${hit.book} ${hit.chapter} ${hit.line}`);

/** La même réponse, en lisant tout. */
function readAll(typed: string, opened: Library = library): readonly string[] {
  const words = readSearchedWords(typed, 'fr');
  return listBooks(opened).flatMap(({ id }) =>
    (readBook(opened, id)?.parts ?? [])
      .flatMap((part) => part.chapters)
      .flatMap((chapter) =>
        (readChapterLines(opened, id, chapter.id) ?? []).flatMap((line, rank) => {
          const text = readLineText(line);
          return text !== null && answers(text, words, 'fr') ? [`${id} ${chapter.id} ${rank}`] : [];
        }),
      ),
  );
}

describe('dans le texte', () => {
  it('chaque mot, et chaque début de mot, avec ou sans accents : rien ne se perd', () => {
    const texts = LINES.map((line) => readLineText(line) ?? '');
    const words = texts.flatMap((text) => text.match(/[\p{L}\p{N}]+/gu) ?? []);
    const beginnings = words.flatMap((word) => [...word].map((_, index) => word.slice(0, index + 1)));
    const plain = beginnings.map((word) => word.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase());
    const open = plain.map((word) => word.replaceAll('Æ', 'ae').replaceAll('Œ', 'oe'));
    const typed = [...new Set([...beginnings, ...plain, ...open])].filter((word) => word.length > 1);
    expect(typed.length).toBeGreaterThan(150);
    for (const word of typed) {
      const expected = readAll(word);
      expect(expected, word).not.toEqual([]);
      expect(search(word), word).toEqual(expected);
    }
  });

  it.each([
    'coeur simple',
    'noe coeur',
    'le vent',
    'ne coupe pas le coq ecoute',
    'il y a 144000 noix et une ile',
  ])('« %s » : tous les mots dans le même alinéa', (typed) => {
    expect(search(typed)).toEqual(readAll(typed));
    expect(search(typed)).not.toEqual([]);
  });

  it('une phrase de Vigilia ne répond jamais, ni un mot venu de deux alinéas, ni le milieu d’un mot', () => {
    expect(search('baleine')).toEqual([]);
    expect(search('noe barque')).toEqual([]);
    expect(search('uvre')).toEqual([]);
  });

  it('dans l’ordre des livres et des chapitres, ou dans le seul livre ouvert', () => {
    expect(search('souffle')).toEqual(['bateau 1.2 1', 'lettre 1.1 0']);
    expect(search('grande')).toEqual(['bateau 1.1 1']);
    expect(search('grande', 'long')).toEqual([]);
    expect(search('144000', 'long')).toEqual(readAll('144000'));
  });

  it('avance par petits paquets, et n’en lit pas un de plus une fois abandonnée', () => {
    const books = openSearchedBooks(library);
    const all = vi.spyOn(library.rows, 'all');
    const packets = searchBooks({ books, book: 'long' }, ['noix']);
    packets.next();
    const reads = all.mock.calls.length;
    packets.return(undefined);
    expect(packets.next().done).toBe(true);
    expect(all).toHaveBeenCalledTimes(reads);
    all.mockRestore();
  });

  it('chaque chapitre se lit une fois : préparés, les livres répondent sans la base', () => {
    const scope = { books: openSearchedBooks(library), book: null };
    const preparing = prepareBooks(scope);
    // Les titres de deux livres, puis un mot tapé avant la fin.
    preparing.next();
    preparing.next();
    const all = vi.spyOn(library.rows, 'all');
    expect([...searchBooks(scope, ['noix'])].flat()).not.toEqual([]);
    const reads = all.mock.calls.length;
    expect([...preparing].length).toBeGreaterThan(count);
    expect([...searchBooks(scope, ['vent'])].flat()).not.toEqual([]);
    expect(all).toHaveBeenCalledTimes(reads);
    all.mockRestore();
  });
});

describe('dans les titres', () => {
  const titles = (typed: string, book: string | null = null) =>
    searchBookTitles(library, readSearchedWords(typed, 'fr'), book).map(
      ({ book: id, chapter, place }) => `${id} ${chapter ?? '—'} ${place}`,
    );

  it('titre, auteur, traducteur : le livre ; puis le titre d’un chapitre', () => {
    expect(titles('mousse')).toEqual(['long — Un mousse']);
    expect(titles('passagere bateau')).toEqual(['bateau — Un marin, traduit par Une passagère']);
    expect(titles('du depart')).toEqual([
      'lettre 1.1 Lettre au port, partie 1',
      'long 1.1 Le Long Voyage, chapitre 1',
    ]);
  });

  it('un numéro se cherche aussi : « chapitre 12 », « partie une chapitre »', () => {
    expect(titles('chapitre 12')).toEqual(['long 1.12 Le Long Voyage, chapitre 12']);
    expect(titles('partie une chapitre')).toEqual([
      'bateau 1.1 Le Bateau, Partie une, chapitre I',
      'bateau 1.2 Le Bateau, Partie une, chapitre II',
    ]);
  });

  it('les premiers mots d’un chapitre sans titre ne sont pas un titre', () => {
    expect(titles('encore')).toEqual([]);
  });

  it('dans le livre ouvert, ses chapitres seuls', () => {
    expect(titles('voyage')).toContain('long — Un mousse');
    expect(titles('voyage', 'long')[0]).toBe('long 1.1 Le Long Voyage, chapitre 1');
    expect(titles('ramer', 'long')).toEqual([]);
  });

  it('relevés d’avance, un livre à la fois, ils répondent sans la base', () => {
    const asked: string[] = [];
    const counted = {
      readDocument: (name: string) => {
        asked.push(name);
        return library.readDocument(name);
      },
    };
    const preparing = prepareBookTitles(counted);
    preparing.next();
    // La liste des livres, puis le premier.
    expect(asked).toHaveLength(2);
    expect([...preparing]).toHaveLength(listBooks(library).length);
    asked.length = 0;
    expect(searchBookTitles(counted, ['mousse'])).toEqual(searchBookTitles(library, ['mousse']));
    expect([...prepareBookTitles(counted)]).toHaveLength(1);
    expect(asked).toEqual([]);
  });

  it('rien sans mot, ni sans la base des livres', () => {
    expect(searchBookTitles(library, [])).toEqual([]);
    expect(searchBookTitles(null, ['bateau'])).toEqual([]);
  });
});
