// Comparaison de non-régression : bases en mémoire au schéma 0 (phase 0) et au schéma 1.
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, test } from 'vitest';
import {
  compareContentDatabases,
  detectContentDatabaseSchema,
  readComparableDatabase,
  type ComparableDatabase,
} from '../src/content-database-comparison.ts';
import { createTestConfig, LATIN_SOURCE, writeContentDatabase, type TestText } from './content-fixtures.ts';

const openDatabases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of openDatabases.splice(0)) database.close();
});

/** Phrases factices : aucun texte liturgique n'est recopié ici. */
type Schema0Text = { fichier: string; section: string; contenu: string; langue?: string; source?: string };

/** Base au schéma de la phase 0 : tables et colonnes en français, `user_version` à 0. */
function createSchema0Database(texts: Schema0Text[]): DatabaseSync {
  const database = new DatabaseSync(':memory:');
  openDatabases.push(database);
  database.exec(`
    CREATE TABLE sources (id TEXT PRIMARY KEY, nom TEXT NOT NULL, statut TEXT NOT NULL, note TEXT NOT NULL);
    CREATE TABLE textes (id INTEGER PRIMARY KEY, domaine TEXT NOT NULL, fichier TEXT NOT NULL,
      section TEXT NOT NULL, condition TEXT NOT NULL, ordre INTEGER NOT NULL, langue TEXT NOT NULL,
      dynamique INTEGER NOT NULL, contenu TEXT NOT NULL, source_id TEXT NOT NULL);
    CREATE TABLE calendrier (jour TEXT NOT NULL, ordre INTEGER NOT NULL, fichier TEXT NOT NULL,
      titre TEXT NOT NULL, rang TEXT NOT NULL, PRIMARY KEY (jour, ordre));
    INSERT INTO sources VALUES ('do-latin', 'Source latine de test', 'licence_ouverte', 'Source fictive pour les tests.');
    INSERT INTO sources VALUES ('do-francais', 'Source française de test', 'a_clarifier', 'Source fictive pour les tests.');
    INSERT INTO calendrier VALUES ('10-07', 0, 'Sancti/10-07', 'Festum exempli', '5');
  `);
  const insert = database.prepare(
    "INSERT INTO textes (domaine, fichier, section, condition, ordre, langue, dynamique, contenu, source_id) VALUES ('missa', ?, ?, '', 0, ?, 0, ?, ?)",
  );
  for (const text of texts) {
    insert.run(text.fichier, text.section, text.langue ?? 'la', text.contenu, text.source ?? 'do-latin');
  }
  return database;
}

function createSchema1Database(texts: TestText[]): DatabaseSync {
  const database = writeContentDatabase(':memory:', {
    sources: [LATIN_SOURCE],
    texts,
    calendarEntries: [
      { monthDay: '10-07', position: 0, file: 'Sancti/10-07', title: 'Festum exempli', rank: '5' },
    ],
  });
  openDatabases.push(database);
  return database;
}

const REFERENCE_TEXTS: Schema0Text[] = [
  { fichier: 'Sancti/10-07', section: 'Introitus', contenu: 'Verba introitus exempli.' },
  { fichier: 'Ordo/Ordo', section: 'texte', contenu: 'Prima linea ordinis.' },
  { fichier: 'Ordo/OrdoN', section: 'texte', contenu: 'Linea ordinis novi.' },
  { fichier: 'Sancti/10-07', section: 'Comment', contenu: 'Nota operis.' },
];

const CANDIDATE_TEXTS: TestText[] = [
  { file: 'Sancti/10-07', section: 'Introitus', content: 'Verba introitus exempli.' },
  { file: 'Ordo/Ordo', section: '__preamble', content: 'Prima linea ordinis.' },
];

function compare(reference: ComparableDatabase, candidate: ComparableDatabase) {
  return compareContentDatabases(reference, candidate, createTestConfig().exclusions);
}

describe('detectContentDatabaseSchema', () => {
  test('schéma 0, schéma 1, schéma inconnu', () => {
    expect(detectContentDatabaseSchema(createSchema0Database([]))).toBe(0);
    expect(detectContentDatabaseSchema(createSchema1Database([]))).toBe(1);
    const unknown = new DatabaseSync(':memory:');
    openDatabases.push(unknown);
    unknown.exec('PRAGMA user_version = 7; CREATE TABLE autre (id INTEGER);');
    expect(() => detectContentDatabaseSchema(unknown)).toThrow(/^Schéma inconnu \(user_version 7\)/);
  });

  test('schéma 0 : « texte » devient « __preamble », « do-francais » devient « do-french »', () => {
    const database = readComparableDatabase(
      createSchema0Database([
        { fichier: 'Ordo/Ordo', section: 'texte', contenu: 'Ligne.', langue: 'fr', source: 'do-francais' },
      ]),
    );

    expect(database.texts).toEqual([
      expect.objectContaining({ section: '__preamble', sourceId: 'do-french', isRenamedPreamble: true }),
    ]);
    expect(database.sources.map((source) => source.id)).toEqual(['do-french', 'do-latin']);
  });
});

describe('compareContentDatabases', () => {
  test('textes retirés expliqués par une règle, préambule renommé : succès', () => {
    const reference = readComparableDatabase(createSchema0Database(REFERENCE_TEXTS));
    const candidate = readComparableDatabase(createSchema1Database(CANDIDATE_TEXTS));

    const { summary, details, isSuccessful } = compare(reference, candidate);

    expect(isSuccessful).toBe(true);
    expect(summary).toMatchObject({
      referenceSchemaVersion: 0,
      candidateSchemaVersion: 1,
      identicalTextCount: 2,
      renamedPreambleCount: 1,
      excludedTextCount: 2,
      excludedTextCounts: { file: 1, sectionName: 1, section: 0 },
      excludedTextCountsByLanguage: { la: 2 },
      missingTextCount: 0,
      addedTextCount: 0,
      changedTextCount: 0,
      presentButExcludedTextCount: 0,
      calendar: {
        referenceEntryCount: 1,
        candidateEntryCount: 1,
        identicalEntryCount: 1,
        differentEntryCount: 0,
      },
    });
    expect(summary.excludedTextCountsByElement).toEqual([
      { kind: 'file', element: 'missa/Ordo/OrdoN', count: 1 },
      { kind: 'sectionName', element: 'Comment', count: 1 },
    ]);
    expect(details.excluded[0]).toMatchObject({
      file: 'Ordo/OrdoN',
      section: '__preamble',
      reason: 'Raison de test.',
    });
  });

  test('texte absent sans règle, texte ajouté, texte changé : échec, chaque cas listé', () => {
    const reference = readComparableDatabase(createSchema1Database(CANDIDATE_TEXTS));
    const candidate = readComparableDatabase(
      createSchema1Database([
        { file: 'Sancti/10-07', section: 'Introitus', content: 'Verba mutata.' },
        { file: 'Sancti/10-08', section: 'Introitus', content: 'Verba nova.' },
      ]),
    );

    const { summary, details, isSuccessful } = compare(reference, candidate);

    expect(isSuccessful).toBe(false);
    expect(summary).toMatchObject({
      missingTextCount: 1,
      addedTextCount: 1,
      changedTextCount: 1,
      excludedTextCount: 0,
    });
    expect(details.missing[0]).toMatchObject({ file: 'Ordo/Ordo', section: '__preamble' });
    expect(details.added[0]).toMatchObject({ file: 'Sancti/10-08' });
    expect(details.changed[0]?.fields).toEqual(['content']);
  });

  test('texte du candidat visé par une règle d’exclusion : échec', () => {
    const reference = readComparableDatabase(createSchema1Database(CANDIDATE_TEXTS));
    const candidate = readComparableDatabase(
      createSchema1Database([
        ...CANDIDATE_TEXTS,
        { file: 'Sancti/10-07', section: 'Comment', content: 'Nota.' },
      ]),
    );

    const { summary, details, isSuccessful } = compare(reference, candidate);

    expect(isSuccessful).toBe(false);
    expect(summary.presentButExcludedTextCount).toBe(1);
    expect(details.presentButExcluded[0]).toMatchObject({
      section: 'Comment',
      kind: 'sectionName',
      element: 'Comment',
    });
  });

  test('calendrier différent : échec', () => {
    const reference = readComparableDatabase(createSchema1Database(CANDIDATE_TEXTS));
    const database = createSchema1Database(CANDIDATE_TEXTS);
    database.exec("UPDATE calendar_entries SET rank = '4'");
    const candidate = readComparableDatabase(database);

    const { summary, isSuccessful } = compare(reference, candidate);

    expect(isSuccessful).toBe(false);
    expect(summary.calendar.differentEntryCount).toBe(1);
  });
});
