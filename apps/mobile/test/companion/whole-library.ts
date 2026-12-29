// Bibliothèque de fantaisie qui a les 73 livres, avec leurs vrais nombres de chapitres : le plan de la lectio divina en a
// besoin. Un verset par chapitre, inventé et plus ou moins long : le dépôt est public.
import { DatabaseSync } from 'node:sqlite';
import { LIBRARY_DATABASE_SCHEMA, LIBRARY_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import type { BookSection, Library } from '../../src/library/library-types.ts';
import { createOpenLibrary } from '../../src/library/open-library.ts';
import { createNodeConnection } from '../node-connection.ts';

/** Livres et chapitres de la Vulgate, dans son ordre : « gn 50 ». Les Maccabées y suivent les prophètes. */
const BOOKS: readonly (readonly [section: BookSection, list: string])[] = [
  ['law', 'gn 50, ex 40, lv 27, nb 36, dt 34'],
  [
    'history',
    'jos 24, jg 21, rt 4, 1s 31, 2s 24, 1r 22, 2r 25, 1ch 29, 2ch 36, esd 10, ne 13, tb 14, jdt 16, est 16',
  ],
  ['wisdom', 'jb 42, ps 150, pr 31, qo 12, ct 8, sg 19, si 51'],
  [
    'prophets',
    'is 66, jr 52, lm 5, ba 6, ez 48, dn 14, os 14, jl 3, am 9, ab 1, jon 4, mi 7, na 3, ha 3, so 3',
  ],
  ['prophets', 'ag 2, za 14, ml 4'],
  ['history', '1m 16, 2m 15'],
  ['gospels', 'mt 28, mc 16, lc 24, jn 21'],
  [
    'acts-and-letters',
    'ac 28, rm 16, 1co 16, 2co 13, ga 6, ep 6, ph 4, col 4, 1th 5, 2th 3, 1tm 6, 2tm 4, tt 3',
  ],
  ['acts-and-letters', 'phm 1, he 13, jc 5, 1p 5, 2p 3, 1jn 5, 2jn 1, 3jn 1, jude 1'],
  ['revelation', 'ap 22'],
];

export const WHOLE_BOOKS = BOOKS.flatMap(([section, list]) =>
  list.split(', ').map((words) => {
    const [id = '', count = '0'] = words.split(' ');
    return { id, name: `Livre ${id}`, section, chapterCount: Number(count) };
  }),
);

/** Longueur inventée d'un chapitre : de 1 à 6 fois la même phrase. */
const writeChapter = (id: string, chapter: number): string =>
  `Verset de ${id} ${chapter}. `.repeat(1 + ((chapter * 7) % 6)).trim();

export type WholeOptions = {
  /** Bibles présentes, dans l'ordre du choix. */
  readonly bibles?: readonly string[];
  /** Livre que ces Bibles n'ont pas. */
  readonly missingBook?: string;
};

/** Bibliothèque ouverte, comme l'app l'ouvre. */
export function createWholeLibrary({ bibles = ['crampon'], missingBook }: WholeOptions = {}): Library {
  const database = new DatabaseSync(':memory:');
  database.exec(LIBRARY_DATABASE_SCHEMA);
  const insertBible = database.prepare('INSERT INTO bibles VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const insertBook = database.prepare('INSERT INTO books VALUES (?, ?, ?, ?, ?, ?)');
  const insertVerse = database.prepare('INSERT INTO verses VALUES (?, ?, ?, 1, ?, 0)');
  database.exec('BEGIN');
  WHOLE_BOOKS.forEach(({ id, name, section, chapterCount }, index) =>
    insertBook.run(id, index + 1, name, `Liber ${id}`, section, chapterCount),
  );
  bibles.forEach((bible, index) => {
    const language = bible === 'vulgate' ? 'la' : 'fr';
    insertBible.run(bible, index + 1, `Bible ${bible}`, 'Détail.', language, 'vulgate', '', bible, 'libre');
    for (const { id, chapterCount } of WHOLE_BOOKS.filter((book) => book.id !== missingBook)) {
      for (let chapter = 1; chapter <= chapterCount; chapter += 1) {
        insertVerse.run(bible, id, chapter, writeChapter(id, chapter));
      }
    }
  });
  database.exec(`COMMIT; PRAGMA user_version = ${LIBRARY_DATABASE_SCHEMA_VERSION}`);
  return createOpenLibrary(createNodeConnection(database), 'entiere.sqlite');
}
