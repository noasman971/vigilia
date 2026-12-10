// Données de test : fiches, configuration, mini-copie de Divinum Officium et bases au schéma courant.
// Les textes sont des phrases factices : aucun texte liturgique n'est recopié ici.
import { DatabaseSync } from 'node:sqlite';
import {
  CONTENT_DATABASE_SCHEMA_SQL,
  CONTENT_DATABASE_SCHEMA_VERSION,
  type ContentMetadataName,
  type TextDomain,
  type TextSource,
} from '@vigilia/content-schema';
import { computeContentFingerprint } from '../src/content-fingerprint.ts';
import type { DivinumOfficiumConfig } from '../src/divinum-officium.ts';
import { writeRepositoryFile } from './git-repository.ts';

/** Fiche publiable, au format des fiches du dépôt. */
export const LATIN_SOURCE: TextSource = {
  id: 'do-latin',
  name: 'Source latine de test',
  authors: ['Projet de test'],
  edition: 'Version 1',
  url: 'https://example.org/latin',
  license: 'MIT',
  rightsStatus: 'licence_ouverte',
  proof: 'Fichier LICENSE de test',
  digitalFile: 'Fichiers texte saisis pour les tests.',
  note: 'Source fictive pour les tests.',
};

/** Fiche non publiable : elle n'entre que dans la base privée. */
export const FRENCH_SOURCE: TextSource = {
  ...LATIN_SOURCE,
  id: 'do-french',
  name: 'Source française de test',
  rightsStatus: 'a_clarifier',
};

const TEST_REASON = 'Raison de test.';

/** Configuration de test : deux corpus, trois règles d'exclusion qui servent toutes. */
export function createTestConfig(overrides: Partial<DivinumOfficiumConfig> = {}): DivinumOfficiumConfig {
  return {
    repositoryUrl: 'https://example.org/divinum-officium.git',
    commit: 'a'.repeat(40),
    publicSparseCheckoutPaths: ['/web/www/missa/Latin/'],
    privateSparseCheckoutPaths: ['/web/www/missa/Francais/'],
    corpora: [
      { languageFolder: 'Latin', language: 'la', sourceId: 'do-latin' },
      { languageFolder: 'Francais', language: 'fr', sourceId: 'do-french' },
    ],
    calendarSourceId: 'do-latin',
    includedFolders: { missa: ['Commune', 'Sancti', 'Ordo'], horas: ['Sancti', 'Psalterium'] },
    exclusions: {
      files: [{ reason: TEST_REASON, paths: ['missa/Ordo/OrdoN'] }],
      sectionNames: [{ reason: TEST_REASON, names: ['Comment'] }],
      sections: [{ reason: TEST_REASON, path: 'horas/Sancti/04-23', section: 'Lectio94' }],
    },
    ...overrides,
  };
}

/** Exclusions vides, pour les tests qui ne portent pas sur le tri. */
export const NO_EXCLUSIONS: DivinumOfficiumConfig['exclusions'] = {
  files: [],
  sectionNames: [],
  sections: [],
};

/**
 * Lignes de test de `Tabulae/Tempora/Generale.txt` : une clé jamais lue valable pour 1960 (écartée),
 * une ligne d'une autre version (ignorée). Aucun remplacement : les fichiers du temporal manquent.
 */
export const MINI_TEMPORAL_SUBSTITUTIONS = [
  'C05-18=Votive/Exemplum;;1960 Newcal',
  'Tempora/Adv1-0=Tempora/Adv1-0o;;1570',
  '',
].join('\r\n');

/**
 * Écrit une mini-copie de Divinum Officium (web/www) dans un dossier.
 * missa/Sancti/10-07 : [Officium], [Rank], [Introitus], [Comment], [Oratio] par renvoi.
 */
export function writeMiniDivinumOfficium(cacheDirectory: string): void {
  const write = (path: string, content: string) =>
    writeRepositoryFile(cacheDirectory, `web/www/${path}`, content);
  write(
    'missa/Latin/Sancti/10-07.txt',
    [
      '[Officium]',
      'Festum exempli',
      '',
      '[Rank]',
      'Titulus;;Duplex;;5',
      '',
      '[Introitus]',
      'Verba introitus exempli.',
      '',
      '[Comment]',
      'Nota operis.',
      '',
      '[Oratio]',
      '@Commune/C1',
      '',
    ].join('\n'),
  );
  write('missa/Latin/Commune/C1.txt', '[Oratio]\nOratio communis exempli.\n');
  write('missa/Latin/Ordo/Ordo.txt', 'Prima linea ordinis.\nSecunda linea ordinis.\n');
  write('missa/Latin/Ordo/OrdoN.txt', 'Linea ordinis novi.\n');
  write('horas/Latin/Sancti/04-23.txt', '[Lectio93]\nLectio exempli.\n\n[Lectio94]\nAlia lectio exempli.\n');
  write('horas/Latin/Psalterium/Psalmi/Psalm1.txt', 'Versus primus.\nVersus secundus.\n');
  write('missa/Francais/Sancti/10-07.txt', "[Introitus]\nTexte d'essai de l'introït.\n");
  write('missa/Francais/Ordo/OrdoN.txt', "Ligne d'essai.\n");
  write('Tabulae/Kalendaria/1570.txt', '10-07=10-07=Festum exempli=5=\n10-08=10-08=Alterum festum=3=\n');
  write('Tabulae/Kalendaria/1888.txt', '');
  write('Tabulae/Kalendaria/1906.txt', '');
  write('Tabulae/Kalendaria/1939.txt', '');
  write('Tabulae/Kalendaria/1954.txt', '');
  write('Tabulae/Kalendaria/1955.txt', '10-08=XXXXX\n');
  write('Tabulae/Kalendaria/1960.txt', '');
  write('Tabulae/Tempora/Generale.txt', MINI_TEMPORAL_SUBSTITUTIONS);
}

/** Un texte à écrire dans une base de test. */
export type TestText = {
  domain?: TextDomain;
  file?: string;
  section?: string;
  variantCondition?: string;
  language?: string;
  position?: number;
  isDayDependent?: boolean;
  content?: string;
  sourceId?: string;
};

/** Ce qu'une base de test contient. */
export type TestDatabaseContent = {
  sources?: TextSource[];
  texts?: TestText[];
  calendarEntries?: {
    monthDay: string;
    position: number;
    file: string;
    title: string;
    rank: string;
    sourceId?: string;
  }[];
  temporalSubstitutions?: { fromFile: string; toFile: string; sourceId?: string }[];
};

/**
 * Écrit une base publique au schéma courant, avec ses métadonnées complètes et la bonne empreinte.
 * @returns La base ouverte, à fermer par l'appelant.
 */
export function writeContentDatabase(path: string, content: TestDatabaseContent): DatabaseSync {
  const database = new DatabaseSync(path);
  database.exec('PRAGMA foreign_keys = ON;');
  database.exec(CONTENT_DATABASE_SCHEMA_SQL);
  insertTestSources(database, content.sources ?? [LATIN_SOURCE]);
  insertTestTexts(database, content.texts ?? []);
  insertTestCalendarEntries(database, content.calendarEntries ?? []);
  const insertSubstitution = database.prepare(
    'INSERT INTO temporal_substitutions (from_file, to_file, source_id) VALUES (?, ?, ?)',
  );
  for (const entry of content.temporalSubstitutions ?? []) {
    insertSubstitution.run(entry.fromFile, entry.toFile, entry.sourceId ?? 'do-latin');
  }
  writeTestMetadata(database);
  return database;
}

function insertTestSources(database: DatabaseSync, sources: TextSource[]): void {
  const insertSource = database.prepare(
    `INSERT INTO sources (id, name, authors, edition, url, license, rights_status, proof, digital_file, note,
       reviewer, reviewed_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const source of sources) {
    insertSource.run(
      source.id,
      source.name,
      JSON.stringify(source.authors),
      source.edition,
      source.url,
      source.license,
      source.rightsStatus,
      source.proof,
      source.digitalFile,
      source.note,
      source.review?.reviewer ?? null,
      source.review?.reviewedOn ?? null,
    );
  }
}

function insertTestTexts(database: DatabaseSync, texts: TestText[]): void {
  const insertText = database.prepare(
    `INSERT INTO texts (domain, file, section, variant_condition, language, position, is_day_dependent, content,
       source_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const text of texts) {
    insertText.run(
      text.domain ?? 'missa',
      text.file ?? 'Sancti/10-07',
      text.section ?? 'Introitus',
      text.variantCondition ?? '',
      text.language ?? 'la',
      text.position ?? 0,
      text.isDayDependent ? 1 : 0,
      text.content ?? 'Verba introitus exempli.',
      text.sourceId ?? 'do-latin',
    );
  }
}

function insertTestCalendarEntries(
  database: DatabaseSync,
  entries: NonNullable<TestDatabaseContent['calendarEntries']>,
): void {
  const insertCalendarEntry = database.prepare(
    'INSERT INTO calendar_entries (month_day, position, file, title, rank, source_id) VALUES (?, ?, ?, ?, ?, ?)',
  );
  for (const entry of entries) {
    insertCalendarEntry.run(
      entry.monthDay,
      entry.position,
      entry.file,
      entry.title,
      entry.rank,
      entry.sourceId ?? 'do-latin',
    );
  }
}

/** Date de construction écrite dans les bases de test. */
const TEST_BUILT_AT = '2026-12-04T00:00:00Z';

/**
 * Écrit `metadata` comme la construction : les neuf noms, une base publique, le commit de
 * `createTestConfig`, les langues et le nombre de textes de la base, son empreinte.
 */
function writeTestMetadata(database: DatabaseSync): void {
  const config = createTestConfig();
  const languages = database
    .prepare('SELECT DISTINCT language FROM texts ORDER BY language')
    .all()
    .map((row) => String(row.language));
  const textCount = Number(database.prepare('SELECT count(*) AS n FROM texts').get()?.n);
  const metadata: Record<ContentMetadataName, string> = {
    schema_version: String(CONTENT_DATABASE_SCHEMA_VERSION),
    database_kind: 'public',
    built_at: TEST_BUILT_AT,
    vigilia_commit: 'unknown',
    divinum_officium_repository: config.repositoryUrl,
    divinum_officium_commit: config.commit,
    languages: JSON.stringify(languages),
    text_count: String(textCount),
    content_fingerprint: computeContentFingerprint(database),
  };
  const insertMetadata = database.prepare('INSERT INTO metadata (name, value) VALUES (?, ?)');
  for (const [name, value] of Object.entries(metadata)) insertMetadata.run(name, value);
}
