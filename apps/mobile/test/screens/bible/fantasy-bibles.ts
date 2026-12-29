// Bibliothèque et psautier de fantaisie, pour les tests de la Bible : le vrai schéma, la vraie ouverture, des versets
// inventés (« Verset 3 de jn 1, fillion. »). Le dépôt est public : aucun texte d'une vraie Bible n'entre ici. Seules les
// longueurs des chapitres sont vraies, là où la Vulgate et l'hébreu ne coupent pas au même endroit.
import { DatabaseSync } from 'node:sqlite';
import { createMemoryTextLookup, type TextLookup } from '@vigilia/content-reader';
import { LIBRARY_DATABASE_SCHEMA, LIBRARY_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import type { BibleId, BookId, Library } from '../../../src/library/library-types.ts';
import { createOpenLibrary } from '../../../src/library/open-library.ts';
import { createNodeConnection } from '../../node-connection.ts';

type Numbering = 'vulgate' | 'hebrew';

/** Ordre du choix, comme dans l'app. La Bible Crampon seule est publiable : elle est la bibliothèque publique. */
const BIBLES = [
  ['fillion', 'Bible Fillion', 'fr', 'vulgate', ''],
  ['vulgate', 'Vulgate', 'la', 'vulgate', ''],
  ['tours', 'Bible de Tours', 'fr', 'vulgate', ''],
  ['crampon', 'Bible Crampon', 'fr', 'hebrew', 'Mention de fantaisie, CC BY-SA 4.0'],
] as const;

export const ALL_BIBLES: readonly BibleId[] = BIBLES.map(([id]) => id);

const PSALM_COUNT = 150;
/** Longueur des psaumes et des chapitres dont rien ne dépend. */
const ORDINARY_LENGTH = 5;

/** Longueur de tous les psaumes ; `known` : ceux dont les tests se servent. */
const listPsalmLengths = (known: Readonly<Record<number, number>>): readonly number[] =>
  Array.from({ length: PSALM_COUNT }, (_, index) => known[index + 1] ?? ORDINARY_LENGTH);

/** Livres, dans l'ordre de la Vulgate : nom, nom latin, partie, puis les longueurs de ses chapitres. */
const BOOKS: readonly (readonly [
  id: BookId,
  name: string,
  latinName: string,
  section: string,
  lengths: Readonly<Record<Numbering, readonly number[]>>,
])[] = [
  ['gn', 'Genèse', 'Genesis', 'law', same([31, 25, 24])],
  ['1s', '1 Samuel (1 Rois)', 'I Regum', 'history', same([28, 36])],
  ['1r', '1 Rois (3 Rois)', 'III Regum', 'history', same([53, 46])],
  ['jb', 'Job', 'Job', 'wisdom', same([22])],
  [
    'ps',
    'Psaumes',
    'Psalmi',
    'wisdom',
    {
      vulgate: listPsalmLengths({
        ...{ 8: 10, 9: 39, 10: 8, 22: 6, 50: 21, 109: 7, 113: 26, 114: 9, 115: 10, 116: 2, 129: 8 },
        ...{ 146: 11, 147: 9, 148: 14 },
      }),
      hebrew: listPsalmLengths({
        ...{ 8: 10, 9: 21, 10: 18, 11: 7, 23: 6, 51: 21, 110: 7, 114: 8, 115: 18, 116: 19, 117: 2, 130: 8 },
        ...{ 147: 20, 148: 14 },
      }),
    },
  ],
  ['qo', 'Ecclésiaste', 'Ecclesiastes', 'wisdom', same([18, 26, 22])],
  ['ct', 'Cantique des cantiques', 'Canticum canticorum', 'wisdom', same([16, 17, 11, 16, 17, 12])],
  ['si', 'Ecclésiastique', 'Ecclesiasticus', 'wisdom', same([40, 23, 34])],
  ['jl', 'Joël', 'Joel', 'prophets', { vulgate: [20, 32, 21], hebrew: [20, 27, 5, 21] }],
  ['ab', 'Abdias', 'Abdias', 'prophets', same([21])],
  ['ml', 'Malachie', 'Malachias', 'prophets', { vulgate: [14, 17, 18, 6], hebrew: [14, 17, 24] }],
  ['mt', 'Saint Matthieu', 'secundum Matthæum', 'gospels', same([25, 23])],
  ['lc', 'Saint Luc', 'secundum Lucam', 'gospels', same([80, 52])],
  ['jn', 'Saint Jean', 'secundum Joannem', 'gospels', same([51, 25, 36])],
  [
    'ac',
    'Actes des apôtres',
    'Actus Apostolorum',
    'acts-and-letters',
    same([26, 47, 26, 37, 42, 15, 59, 40]),
  ],
  ['1co', '1 Corinthiens', 'I ad Corinthios', 'acts-and-letters', same([31, 16])],
  ['1jn', '1 Jean', 'I Joannis', 'acts-and-letters', same([10, 29])],
  ['jude', 'Saint Jude', 'Judæ', 'acts-and-letters', same([25])],
  ['ap', 'Apocalypse', 'Apocalypsis', 'revelation', same([20, 29])],
];

function same(lengths: readonly number[]): Readonly<Record<Numbering, readonly number[]>> {
  return { vulgate: lengths, hebrew: lengths };
}

/** Clé d'un verset : « crampon jn 3:16 ». */
export const describeVerse = (bible: BibleId, book: BookId, chapter: number, verse: number): string =>
  `${bible} ${book} ${chapter}:${verse}`;

/** Texte d'un verset, sans rien qui le change à l'écran : ni deux-points, ni guillemet. */
export const writeVerse = (bible: BibleId, book: BookId, chapter: number, verse: number): string =>
  `Verset ${verse} de ${book} ${chapter}, ${bible}.`;

export type FantasyOptions = {
  /** Bibles présentes ; sans elle, les quatre. */
  readonly bibles?: readonly BibleId[];
  /** Textes à part, par clé (`describeVerse`) ; `null` : ce verset manque. */
  readonly texts?: Readonly<Record<string, string | null>>;
  /** Versets où un alinéa finit, par clé. */
  readonly paragraphEnds?: readonly string[];
  /** Livres qu'une Bible n'a pas, « tours si ». */
  readonly missingBooks?: readonly string[];
  /** Documents, par nom : commentaires (`fantasy-commentaries.ts`), introductions. Sans eux, la bibliothèque n'en a pas. */
  readonly documents?: Readonly<Record<string, unknown>>;
};

function fillVerses(database: DatabaseSync, options: FantasyOptions): void {
  const { texts = {}, paragraphEnds = [], missingBooks = [] } = options;
  const insert = database.prepare('INSERT INTO verses VALUES (?, ?, ?, ?, ?, ?)');
  const ends = new Set(paragraphEnds);
  for (const [bible, , , numbering] of BIBLES) {
    if (!(options.bibles ?? ALL_BIBLES).includes(bible)) continue;
    for (const [book, , , , lengths] of BOOKS) {
      if (missingBooks.includes(`${bible} ${book}`)) continue;
      lengths[numbering].forEach((length, index) => {
        for (let verse = 1; verse <= length; verse += 1) {
          const key = describeVerse(bible, book, index + 1, verse);
          const text = texts[key] === undefined ? writeVerse(bible, book, index + 1, verse) : texts[key];
          if (text !== null) insert.run(bible, book, index + 1, verse, text, ends.has(key) ? 1 : 0);
        }
      });
    }
  }
}

/** Bibliothèque ouverte, comme l'app l'ouvre. */
export function createFantasyLibrary(options: FantasyOptions = {}): Library {
  const { bibles = ALL_BIBLES } = options;
  const database = new DatabaseSync(':memory:');
  database.exec(LIBRARY_DATABASE_SCHEMA);
  const insertBible = database.prepare('INSERT INTO bibles VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  BIBLES.filter(([id]) => bibles.includes(id)).forEach(([id, name, language, numbering, credit], index) =>
    insertBible.run(id, index + 1, name, `Détail de ${name}.`, language, numbering, credit, id, 'libre'),
  );
  const insertBook = database.prepare('INSERT INTO books VALUES (?, ?, ?, ?, ?, ?)');
  BOOKS.forEach(([id, name, latinName, section, { vulgate }], index) =>
    insertBook.run(id, index + 1, name, latinName, section, vulgate.length),
  );
  // Une seule transaction : quelques milliers de versets.
  database.exec('BEGIN');
  fillVerses(database, options);
  const insertDocument = database.prepare('INSERT INTO documents VALUES (?, ?)');
  for (const [name, content] of Object.entries(options.documents ?? {})) {
    insertDocument.run(name, JSON.stringify(content));
  }
  database.exec(`COMMIT; PRAGMA user_version = ${LIBRARY_DATABASE_SCHEMA_VERSION}`);
  return createOpenLibrary(createNodeConnection(database), 'fantaisie.sqlite');
}

/** Lignes d'un psaume du psautier latin de fantaisie, à la façon de la base : « 109:1a Versus… ». */
const PSALTER_LINES: Readonly<Record<number, readonly string[]>> = {
  // Le verset 7 est dans la ligne du 8 ; le titre (verset 1) n'est pas gardé.
  8: [
    '8:2a Prímus octávi, * pars prior.',
    '8:2b Prímus octávi, * pars áltera.',
    ...[3, 4, 5, 6, 8, 9, 10].map((verse) => `8:${verse} Versus ${verse} octávi, * finis.`),
  ],
  // Une antienne revient entre les versets : elle n'a pas de numéro.
  94: [
    '94:1 Veníte ad fábulam: * jubilémus.',
    '$ant',
    '94:2 Versus secúndus. ‡ (3) Tértius.',
    '$ant',
    '94:4 Quartus.',
  ],
  109: [
    '109:1a Dixit fábula magnæ rosæ: * Sede hic.',
    '109:1b (fit reverentia) Donec ponam pœnam, * finem.',
    ...[2, 3, 4, 5, 6, 7].map((verse) => `109:${verse} Versus ${verse} centésimi noni, * finis.`),
  ],
};

/** Psautier latin de la base de contenu : les psaumes de fantaisie, et trois versets pour chacun des autres. */
export function createFantasyPsalter(lines = PSALTER_LINES): TextLookup {
  return createMemoryTextLookup(
    Array.from({ length: PSALM_COUNT }, (_, index) => index + 1).map((psalm) => ({
      ...{ domain: 'horas', file: `Psalterium/Psalmorum/Psalm${psalm}`, section: '__preamble' },
      text: (lines[psalm] ?? [1, 2, 3].map((verse) => `${psalm}:${verse} Versus ${verse}, * finis.`)).join(
        '\n',
      ),
    })),
  );
}
