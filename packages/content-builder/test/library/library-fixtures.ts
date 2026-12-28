// Petites sources de la bibliothèque, écrites dans un dossier temporaire. Textes de fantaisie seulement : le dépôt est
// public. Des documents du chapelet, il ne reste que les mots qui servent de repères à la lecture.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { RightsStatus, TextSource } from '@vigilia/content-schema';
import type { SourceChapters } from '../../src/library/bible-sources.ts';
import {
  CATALOGUE_BIBLES,
  ROSARY_SOURCE_ID,
  type BibleSourceKey,
} from '../../src/library/library-catalogue.ts';
import { resolveContentPaths, type ContentPaths } from '../../src/paths.ts';

export type BibleTexts = Record<BibleSourceKey, SourceChapters>;

/** Livre des sources : sa ligne de livres.json, et ses quatre textes. */
export type FantasyBook = {
  readonly id: string;
  readonly name: string;
  readonly latinName: string;
  /** Fichier du livre, sans « .json ». */
  readonly file: string;
  readonly texts: BibleTexts;
};

const BIBLE_NAMES: Readonly<Record<BibleSourceKey, string>> = {
  v: 'Vulgate',
  f: 'Fillion',
  r: 'Tours',
  c: 'Crampon',
};

/** Un mot par Bible : le retrouver dans un fichier dit que son texte y est. */
export const readMarker = (bible: BibleSourceKey): string => `texte de ${BIBLE_NAMES[bible]}`;

/** Chapitres de fantaisie : « texte de Tours, gn 1, verset 1 ». */
export function makeChapters(
  bible: BibleSourceKey,
  book: string,
  verseCounts: readonly number[],
): SourceChapters {
  return Object.fromEntries(
    verseCounts.map((count, index) => [
      String(index + 1),
      Object.fromEntries(
        Array.from({ length: count }, (_, rank) => [
          String(rank + 1),
          `${readMarker(bible)}, ${book} ${index + 1}, verset ${rank + 1}`,
        ]),
      ),
    ]),
  );
}

export function makeBook(id: string, verseCounts: readonly number[] = [2], file = 'b0'): FantasyBook {
  const texts = {
    v: makeChapters('v', id, verseCounts),
    f: makeChapters('f', id, verseCounts),
    r: makeChapters('r', id, verseCounts),
    c: makeChapters('c', id, verseCounts),
  };
  return { id, name: `Livre ${id}`, latinName: `Liber ${id}`, file, texts };
}

/** Dix livres, un au moins par partie de la Bible, dans l'ordre des sources : les Maccabées avant Job. */
export const makeBooks = (): FantasyBook[] => [
  makeBook('gn', [3, 11]),
  makeBook('jos'),
  makeBook('1m', [2], 'b1'),
  makeBook('2m', [2], 'b1'),
  makeBook('jb', [2], 'b1'),
  makeBook('ps', [2, 3], 'b2'),
  makeBook('is', [2], 'b2'),
  makeBook('mt', [2], 'b3'),
  makeBook('ac', [2], 'b3'),
  makeBook('ap', [2], 'b3'),
];

/** Remplace le texte d'un livre dans une Bible. */
export const withText = (
  book: FantasyBook,
  bible: BibleSourceKey,
  chapters: SourceChapters,
): FantasyBook => ({
  ...book,
  texts: { ...book.texts, [bible]: chapters },
});

export function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
}

const countChapters = (chapters: SourceChapters): number => Object.keys(chapters).length;

/** Écrit livres.json et les fichiers des livres, comme dans content/private/bibles. */
export function writeBibles(directory: string, books: readonly FantasyBook[]): void {
  writeJson(
    join(directory, 'livres.json'),
    books.map(({ id, name, latinName, file, texts: { v, f, c } }) => [
      id,
      name,
      latinName,
      [countChapters(v), countChapters(f), countChapters(c)],
      file,
    ]),
  );
  for (const file of new Set(books.map((book) => book.file))) {
    const texts = books.filter((book) => book.file === file).map((book) => [book.id, book.texts]);
    writeJson(join(directory, `${file}.json`), Object.fromEntries(texts));
  }
}

// ——— Documents du chapelet ———

/** Paragraphe d'un document Word : un texte, ou des morceaux dont le second membre dit le gras. */
export type Paragraph = string | readonly (readonly [text: string, isStrong: boolean])[];

export type WordDocuments = Record<string, readonly Paragraph[]>;

export const SERIES_TITLES = {
  joyful: 'mystères joyeux.docx',
  sorrowful: 'mystères doulourreux.docx',
  glorious: 'mystères glorieux.docx',
  luminous: 'mystères lumineux.docx',
} as const;
export const MERCY_TITLE = 'chapelet de la miséricorde.docx';

const AVE = ['Je vous salue, Marie, ligne une,', 'ligne deux.', 'Amen'];
const GLORIA = 'Gloire au Père, doxologie de fantaisie. Amen';
const CREDO = 'CredoPremière ligne du symbole,Deuxième ligne du symbole;Troisième ligne.';
const RANKS = [1, 2, 3, 4, 5] as const;

/** Lignes d'un mystère, de son titre à sa méditation. */
export const listMysteryLines = (series: string, rank: number): readonly string[] => [
  `${rank === 1 ? '1er' : `${rank}e`} Mystère ${series} : Titre ${series} ${rank}.`,
  `« Passage ${series} ${rank}. » (Lc ${rank}, 1-2)`,
  `Méditation : Offrande ${series} ${rank}, phrase une.`,
  `Méditation ${series} ${rank}, alinéa un.`,
  `Méditation ${series} ${rank}, alinéa deux.`,
];

function makeSeriesDocument(series: string): Paragraph[] {
  return [
    `Chapelet ${series} (simplifié)`,
    'signe de la Croix',
    CREDO,
    'Notre père',
    ...AVE.map((line) => (line === 'Amen' ? `${line} 3 fois` : line)),
    GLORIA,
    ...RANKS.flatMap((rank) => [
      ...listMysteryLines(series, rank),
      '1 Notre Père, 10 je vous salue marie',
      '1 Gloire au Père',
      'O mon Jésus, prière de fantaisie.',
      'O Marie, conçue de fantaisie.',
      '',
    ]),
    `Chapelet ${series} (complet)`,
    'signe de la Croix',
    'Prière pour l’Esprit Saint : Esprit de fantaisie.',
    'Acte de contrition : contrition de fantaisie.',
    'Acte d’offrande : offrande de fantaisie.',
    'Credo de Nicée-Constantinople : autre symbole.',
    'Première petite graine : graine une.',
    'Deuxième petite graine : graine deux.',
    'Troisième petite graine : graine trois.',
    GLORIA,
    ...RANKS.flatMap((rank) => [
      ...listMysteryLines(series, rank),
      '1 Notre Père, 10 je vous salue marie',
      '1 Gloire au Père',
      `Grâces du mystère ${series} ${rank}, descendez.`,
      'O mon Jésus, prière de fantaisie.',
      'Jésus, Marie je prie de fantaisie.',
      'O Marie, conçue de fantaisie.',
    ]),
    'Prière',
    'Dernière oraison, alinéa un.',
    'Alinéa deux.',
    'Ô Dieu écoutez la fantaisie.',
    'Verset final.',
    'Litanies de la Sainte Vierge',
    [
      ['Titre un, ', false],
      ['réponse une', true],
    ],
    '• Titre deux, réponse deux',
    'Nous nous réfugions dans la fantaisie.',
    'Ligne finale.',
  ];
}

const makeMercyDocument = (): Paragraph[] => [
  'Chapelet de la fantaisie',
  'Prières d’ouverture : "Ouverture de fantaisie." (Petit Journal - § 12)',
  '"Ô Sang et Eau, fantaisie." (Petit Journal - § 34)',
  'Notre père',
  ...AVE,
  CREDO,
  ...RANKS.flatMap(() => [
    'Père Éternel : offrande de la dizaine.',
    'Par sa douloureuse Passion : demande de la dizaine. (x10)',
  ]),
];

export const makeDocuments = (): WordDocuments => ({
  [SERIES_TITLES.joyful]: makeSeriesDocument('joyeux'),
  [SERIES_TITLES.sorrowful]: makeSeriesDocument('douloureux'),
  [SERIES_TITLES.glorious]: makeSeriesDocument('glorieux'),
  [SERIES_TITLES.luminous]: makeSeriesDocument('lumineux'),
  [MERCY_TITLE]: makeMercyDocument(),
});

/** Remplace une ligne d'un document ; `replacement` peut en donner plusieurs, ou aucune. */
export function replaceLine(
  document: readonly Paragraph[],
  line: string,
  replacement: readonly Paragraph[],
): readonly Paragraph[] {
  if (!document.includes(line)) throw new Error(`Ligne absente du document : ${line}`);
  return document.flatMap((paragraph) => (paragraph === line ? replacement : [paragraph]));
}

const toRuns = (paragraph: Paragraph) =>
  typeof paragraph === 'string' ? [{ t: paragraph }] : paragraph.map(([t, b]) => (b ? { t, b } : { t }));

/** Écrit documents.json et prieres.json, comme dans content/private/chapelets. */
export function writeDocuments(directory: string, documents: WordDocuments): void {
  const files = Object.entries(documents).map(([name, paragraphs]) => [
    name,
    paragraphs.map((paragraph) => ({ r: toRuns(paragraph) })),
  ]);
  writeJson(join(directory, 'documents.json'), Object.fromEntries(files));
  writeJson(join(directory, 'prieres.json'), {
    croix: { title: 'Signe de la croix', french: 'Croix de fantaisie.' },
    pater: { title: 'Notre Père', french: 'Notre Père de fantaisie.' },
  });
}

// ——— Dépôt entier ———

/** Fiche de fantaisie. */
export const makeSource = (id: string, rightsStatus: RightsStatus): TextSource => ({
  id,
  name: `Source ${id}`,
  authors: ['Projet de test'],
  edition: 'Version 1',
  url: 'https://example.org/source',
  license: 'Licence de test',
  rightsStatus,
  proof: 'Preuve de test',
  digitalFile: 'Fichier de test.',
  note: 'Source fictive pour les tests.',
});

export function writeSource(paths: ContentPaths, source: TextSource): void {
  writeJson(join(paths.sourcesDirectory, `${source.id}.json`), source);
}

export const makeTemporaryDirectory = (): string => mkdtempSync(join(tmpdir(), 'vigilia-bibliotheque-'));

export const privateDirectoryOf = (paths: ContentPaths, name: string): string =>
  join(paths.repositoryRoot, 'content', 'private', name);

/** Dépôt de fantaisie : les fiches des textes du propriétaire, sans les textes. Droits comme au 28 décembre 2026. */
export function createLibraryRepository(): ContentPaths {
  const paths = resolveContentPaths(makeTemporaryDirectory());
  for (const { id, sourceId } of CATALOGUE_BIBLES) {
    writeSource(paths, makeSource(sourceId, id === 'crampon' ? 'licence_ouverte' : 'a_clarifier'));
  }
  writeSource(paths, makeSource(ROSARY_SOURCE_ID, 'a_clarifier'));
  return paths;
}

/** Pose les Bibles et les documents du chapelet du propriétaire. */
export function writePrivateTexts(paths: ContentPaths): void {
  writeBibles(privateDirectoryOf(paths, 'bibles'), makeBooks());
  writeDocuments(privateDirectoryOf(paths, 'chapelets'), makeDocuments());
}

/** Pose une Bible d'un livre dans le dossier de sa source, avec sa fiche et une note : « bible-glaire », « glaire ». */
export function writeFolderBible(
  paths: ContentPaths,
  id: string,
  position: number,
  rightsStatus: RightsStatus,
): void {
  const sourceId = `bible-${id}`;
  const directory = join(paths.privateLibraryTexts, sourceId);
  writeSource(paths, makeSource(sourceId, rightsStatus));
  writeJson(join(directory, 'bible.json'), {
    bible: {
      ...{ id, position, name: `Bible ${id}`, detail: 'Français', language: 'fr' },
      ...{ psalmNumbering: 'vulgate', credit: `Mention ${id}` },
    },
  });
  writeJson(join(directory, 'texte', 'gn.json'), {
    verses: { bible: id, book: 'gn', chapters: { 1: { 1: `dossier ${id}, verset 1`, 2: 'verset 2' } } },
  });
  writeJson(join(directory, 'notes', 'gn.json'), {
    documents: { [`commentary/${id}/gn/1`]: { 1: [['Titre', 'Note.']] } },
  });
}
