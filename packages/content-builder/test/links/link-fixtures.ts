/** Une Bible inventée, assez grande pour que des mots y soient rares, et de quoi monter une base de livres. */
import { createBibleIndex, type BibleIndex } from '../../src/links/bible-index.ts';

/** Versets inventés, chacun avec ses mots ; les autres versets n'ont que des mots de remplissage. */
const VERSES: Readonly<Record<string, string>> = {
  'mt 5 3': 'Le jardinier arrose les tulipes violettes sous la lanterne.',
  'mt 11 18': 'Trois marmottes dansent derrière le vieux moulin enneigé.',
  'mt 12 1': 'Un cordonnier siffle devant la fontaine gelée du village.',
  'jn 6 2': 'La girafe emprunte un parapluie rayé au bibliothécaire.',
  'ps 21 1': 'Titre du chant.',
};
const FILLER = 'Voici une phrase toute simple pour remplir cette page.';

function makeChapters(book: string) {
  const chapters: Record<number, Record<number, string>> = {};
  for (let chapter = 1; chapter <= 30; chapter += 1) {
    chapters[chapter] = Object.fromEntries(
      Array.from({ length: 20 }, (_, index) => [
        index + 1,
        VERSES[`${book} ${chapter} ${index + 1}`] ?? FILLER,
      ]),
    );
  }
  return chapters;
}

export const makeBibleIndex = (): BibleIndex =>
  createBibleIndex([
    {
      bible: {
        ...{ id: 'une', position: 1, name: 'Bible Une', detail: 'Français', language: 'fr', credit: '' },
        psalmNumbering: 'vulgate',
      },
    },
    ...['mt', 'jn', 'ps', '1co'].map((book) => ({
      verses: { bible: 'une', book, chapters: makeChapters(book) },
    })),
  ]);

/** Documents d'un livre inventé : la table, et un chapitre par entrée. */
export const makeBook = (
  id: string,
  chapters: Readonly<
    Record<string, { readonly title?: string; readonly lines: readonly (string | object)[] }>
  >,
): readonly (readonly [string, unknown])[] => [
  [
    `book/${id}`,
    {
      parts: [
        {
          title: '',
          chapters: Object.entries(chapters).map(([key, { title = '' }]) => ({ id: key, title })),
        },
      ],
    },
  ],
  ...Object.entries(chapters).map(([key, { lines }]) => [`book/${id}/${key}`, { lines }] as const),
];
