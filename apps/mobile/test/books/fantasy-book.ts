/** Un livre inventé : le dépôt est public, et aucun texte de livre n'y entre. */
import type { BookChapterDocument, BookDocument } from '@vigilia/content-schema';

const BOOK: BookDocument = {
  title: 'Le Bateau',
  author: 'Un marin',
  translator: 'Une passagère',
  edition: 'Le Port, 1890',
  url: 'https://exemple.invalid/bateau',
  histories: [],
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

/** Une lettre inventée d'un Père inventé : une seule partie, des sections, et un passage perdu. */
const FATHER = { name: 'Saint Timon du Phare', see: 'Évêque du Phare', dates: 'mort vers 99', death: 99 };
const LETTER: BookDocument = {
  ...{ title: 'Lettre au port', author: FATHER.name, father: FATHER, translator: 'Une passagère' },
  ...{ edition: 'Le Port, 1837', url: 'https://exemple.invalid/lettre', date: '2026-12-30' },
  histories: [{ of: null, url: 'https://exemple.invalid/lettre?historique' }],
  ...{ leftOut: [], misprints: [] },
  parts: [
    {
      ...{ name: 'Lettre au port', title: '', unit: 'section' },
      chapters: [
        { id: '1.0', number: null, title: 'Lettre au port.' },
        { id: '1.1', number: '1', title: 'Du départ.' },
        { id: '1.2', number: '2', title: 'Du retour.' },
      ],
    },
  ],
};
/** Un recueil : une lettre par page de la source. */
const LETTERS: BookDocument = {
  ...LETTER,
  title: 'Lettres',
  notices: ['Quelqu’un a rajeuni la langue de ces lettres.'],
  corrections: [{ copied: 'à l’ile', shown: 'à l’île', page: 12 }],
  histories: [
    { of: 'Lettre à l’île', url: 'https://exemple.invalid/ile?historique' },
    { of: 'Lettre au large', url: 'https://exemple.invalid/large?historique' },
  ],
  parts: [
    {
      ...{ name: 'Lettres', title: '', unit: 'letter' },
      chapters: [
        { id: '1.1', number: null, title: 'Lettre à l’île' },
        { id: '1.2', number: null, title: 'Lettre au large' },
      ],
    },
  ],
};
/** Deux discours, dont les chapitres n'ont qu'un numéro. */
const SPEECHES: BookDocument = {
  ...LETTER,
  title: 'Discours',
  otherSources: [{ of: 'Second discours', url: 'https://exemple.invalid/second' }],
  corrections: Array.from({ length: 245 }, (_, index) => ({
    copied: `vagne ${index + 1}`,
    shown: `vague ${index + 1}`,
    page: index + 1,
  })),
  parts: [
    {
      ...{ name: 'Premier discours', title: '' },
      chapters: [
        { id: '1.1', number: 'I', title: '', start: 'Marins, le vent' },
        { id: '1.2', number: 'II', title: '', start: 'Le port est loin' },
      ],
    },
    {
      ...{ name: 'Second discours', title: '' },
      chapters: [{ id: '2.1', number: 'I', title: '', start: 'Encore un mot' }],
    },
  ],
};
const OLD_FATHER = { name: 'Saint Ancien', see: 'Évêque de l’île', dates: 'mort en 40', death: 40 };
const summarize = ({ title, author, translator, father }: BookDocument) => ({
  title,
  author,
  translator,
  father,
});

export const FATHER_DOCUMENTS: Readonly<Record<string, unknown>> = {
  ...BOOK_DOCUMENTS,
  books: {
    ...(BOOK_DOCUMENTS.books as object),
    lettre: summarize(LETTER),
    phare: { ...summarize(LETTER), title: 'Le Phare', translator: null },
    ile: { title: 'De l’île', author: OLD_FATHER.name, translator: null, father: OLD_FATHER },
    maree: {
      ...{ title: 'La Marée', author: 'Anonyme', translator: 'Une passagère' },
      ancient: { written: 'écrit vers l’an 90' },
    },
  },
  'book/discours': SPEECHES,
  'book/discours/1.1': chapter('Marins, le vent est fort.'),
  'book/discours/1.2': chapter('Le port est loin.'),
  'book/discours/2.1': chapter('Encore un mot.'),
  'book/lettres': LETTERS,
  'book/lettres/1.1': chapter('Salut à l’île.'),
  'book/lettres/1.2': chapter('Salut au large.'),
  'book/lettre': LETTER,
  'book/lettre/1.0': chapter('Salut au port.'),
  'book/lettre/1.1': chapter('Le vent souffle.'),
  'book/lettre/1.2': chapter('Il ira au phare.', { missing: 'Il manque ici la page du phare.' }, 'Fin.'),
};

/** Bibliothèque qui n'a que ces documents. */
export const readBookDocument = (name: string): unknown => BOOK_DOCUMENTS[name] ?? null;
