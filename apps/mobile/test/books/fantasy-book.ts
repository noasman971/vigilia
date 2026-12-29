/** Un livre inventé : le dépôt est public, et aucun texte de livre n'y entre. */
import type { BookChapterDocument, BookDocument } from '@vigilia/content-schema';

const BOOK: BookDocument = {
  title: 'Le Bateau',
  author: 'Un marin',
  translator: 'Une passagère',
  edition: 'Le Port, 1890',
  url: 'https://exemple.invalid/bateau',
  date: '2026-12-29',
  leftOut: ['Les remarques de la passagère.'],
  misprints: [{ printed: 'vant', shown: 'vent' }],
  parts: [
    {
      name: 'Partie une',
      title: 'De la mer.',
      chapters: [
        { id: '1.1', number: 'I', title: 'Qu’il faut ramer.' },
        { id: '1.2', number: 'II', title: 'Du vent.' },
      ],
    },
    {
      name: 'Partie deux',
      title: 'De l’île.',
      chapters: [
        { id: '2.0', number: null, title: 'Appel à la terre.' },
        { id: '2.1', number: 'I', title: 'Du sable.' },
      ],
    },
  ],
};

const chapter = (...lines: BookChapterDocument['lines']): BookChapterDocument => ({ lines });

export const BOOK_DOCUMENTS: Readonly<Record<string, unknown>> = {
  books: { bateau: { title: BOOK.title, author: BOOK.author, translator: BOOK.translator } },
  sources: [
    { id: 'autre', documents: ['devotions'], license: 'Licence d’un autre texte' },
    {
      ...{ id: 'livre-bateau', documents: ['book/bateau', 'books'] },
      ...{ license: 'Licence inventée', toProve: 'Le nom du port.' },
    },
  ],
  'book/bateau': BOOK,
  'book/bateau/1.1': chapter('1. Le bateau est ⟦petit⟧.', '⟦La mer⟧ est grande.', '2. Il avance.'),
  'book/bateau/1.2': chapter({ centered: '⟦Voix du marin.⟧' }, 'Il souffle.'),
  'book/bateau/2.0': chapter({ centered: '⟦Voix du phare.⟧' }, 'Venez.'),
  'book/bateau/2.1': chapter('Il est chaud.'),
};

/** Bibliothèque qui n'a que ces documents. */
export const readBookDocument = (name: string): unknown => BOOK_DOCUMENTS[name] ?? null;
