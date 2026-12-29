// Petite bibliothèque en mémoire, à la forme de celle que l'app reçoit. Textes de fantaisie seulement.
import { DatabaseSync } from 'node:sqlite';
import { LIBRARY_DATABASE_SCHEMA, LIBRARY_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import type { RosaryPrayerKey, RosaryTexts } from '../../src/library/library-types.ts';

const SERIES = ['joyful', 'sorrowful', 'glorious', 'luminous'] as const;

/** Toutes les prières que l'app attend ; le type refuse une liste incomplète. */
const PRAYERS: Readonly<Record<RosaryPrayerKey, true>> = {
  'sign-of-the-cross': true,
  credo: true,
  pater: true,
  ave: true,
  'gloria-patri': true,
  'o-my-jesus': true,
  'o-mary-conceived': true,
  'holy-spirit': true,
  contrition: true,
  offering: true,
  'nicene-creed': true,
  'first-small-bead': true,
  'second-small-bead': true,
  'third-small-bead': true,
  'jesus-mary': true,
  'final-prayer': true,
  'final-versicles': true,
  litany: true,
  'we-fly-to-you': true,
  'mercy-opening': true,
  'blood-and-water': true,
  'eternal-father': true,
  'sorrowful-passion': true,
};

/** Document « rosary » de fantaisie : chaque texte dit sa place. */
export function makeRosaryTexts(): RosaryTexts {
  const makeMysteries = (series: string) =>
    [1, 2, 3, 4, 5].map((rank) => ({
      title: `titre ${series} ${rank}`,
      passage: [`passage ${series} ${rank}, alinéa un`, 'alinéa deux'],
      reference: `Lc ${rank}, 1`,
      offering: `offrande ${series} ${rank}`,
      meditation: [`méditation ${series} ${rank}`],
      grace: `grâce ${series} ${rank}`,
    }));
  const prayers = Object.keys(PRAYERS).map((key) => [
    key,
    {
      title: `titre ${key}`,
      paragraphs: [
        [
          { text: `prière ${key}, `, strong: false },
          { text: 'réponse', strong: true },
        ],
      ],
    },
  ]);
  return {
    mysteries: Object.fromEntries(SERIES.map((series) => [series, makeMysteries(series)])),
    prayers: Object.fromEntries(prayers),
  } as unknown as RosaryTexts;
}

export type LibraryOptions = {
  readonly version?: number;
  /** Contenu du document « rosary », tel que dans la base ; absent sans ce champ. */
  readonly rosary?: string;
  /** Nombre de chapitres de la Genèse, de trois versets chacun. */
  readonly chapterCount?: number;
};

/** Base vide, au schéma courant : celle d'une app construite sans les Bibles. */
export function createEmptyLibraryDatabase(version: number = LIBRARY_DATABASE_SCHEMA_VERSION): DatabaseSync {
  const database = new DatabaseSync(':memory:');
  database.exec(`${LIBRARY_DATABASE_SCHEMA}
    INSERT INTO metadata VALUES ('kind', 'public');
    PRAGMA user_version = ${version};`);
  return database;
}

/** Deux Bibles et deux livres, écrits dans un autre ordre que le leur. */
export function createLibraryDatabase({
  version,
  rosary,
  chapterCount = 2,
}: LibraryOptions = {}): DatabaseSync {
  const database = createEmptyLibraryDatabase(version);
  database.exec(`
    INSERT INTO bibles VALUES
      ('crampon', 2, 'Bible Crampon', 'Français.', 'fr', 'hebrew', 'mention de fantaisie', 'bible-crampon', 'libre'),
      ('vulgate', 1, 'Vulgate', 'Latin.', 'la', 'vulgate', '', 'bible-vulgate', 'libre');
    INSERT INTO books VALUES
      ('jn', 2, 'Saint Jean', 'Joannes', 'gospels', 21),
      ('gn', 1, 'Genèse', 'Genesis', 'law', 50);`);
  const insert = database.prepare('INSERT INTO verses VALUES (?, ?, ?, ?, ?, ?)');
  for (const bible of ['vulgate', 'crampon']) {
    for (let chapter = 1; chapter <= chapterCount; chapter += 1) {
      for (const verse of [3, 1, 2]) {
        insert.run(bible, 'gn', chapter, verse, `${bible} ${chapter}, ${verse}`, verse === 2 ? 1 : 0);
      }
    }
  }
  if (rosary !== undefined) database.prepare('INSERT INTO documents VALUES (?, ?)').run('rosary', rosary);
  return database;
}
