// Lecture de la base à comparer : schéma 0 (phase 0), 1 ou 2, en mémoire. Phrases factices.
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, test } from 'vitest';
import { CONTENT_DATABASE_SCHEMA_SQL } from '@vigilia/content-schema';
import { readVigiliaDatabase } from '../src/vigilia-database.ts';

const openDatabases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of openDatabases.splice(0)) database.close();
});

function openMemoryDatabase(): DatabaseSync {
  const database = new DatabaseSync(':memory:');
  openDatabases.push(database);
  // Aucune source n'est écrite : les clés étrangères ne sont pas le sujet de ces tests.
  database.exec('PRAGMA foreign_keys = OFF;');
  return database;
}

describe('readVigiliaDatabase', () => {
  test.each([1, 2])('schéma %i : textes et métadonnées (empreinte, commit)', (schemaVersion) => {
    const database = openMemoryDatabase();
    database.exec(CONTENT_DATABASE_SCHEMA_SQL);
    if (schemaVersion === 1) database.exec('DROP TABLE temporal_substitutions; PRAGMA user_version = 1;');
    database.exec(`
      INSERT INTO metadata (name, value) VALUES ('content_fingerprint', 'sha256:${'a'.repeat(64)}');
      INSERT INTO metadata (name, value) VALUES ('divinum_officium_commit', '${'b'.repeat(40)}');
      INSERT INTO texts (domain, file, section, variant_condition, language, position, is_day_dependent, content,
        source_id) VALUES ('horas', 'Psalterium/Psalmi/Psalm1', '__preamble', '', 'la', 0, 1, 'Versus exempli.', 'do-latin');
    `);
    const result = readVigiliaDatabase(database);
    expect(result.schemaVersion).toBe(schemaVersion);
    expect(result.contentFingerprint).toBe(`sha256:${'a'.repeat(64)}`);
    expect(result.divinumOfficiumCommit).toBe('b'.repeat(40));
    expect(result.texts).toMatchObject([
      { domain: 'horas', file: 'Psalterium/Psalmi/Psalm1', section: '__preamble', isDayDependent: true },
    ]);
  });

  test('schéma 0 : section « texte » lue comme __preamble, pas de métadonnées', () => {
    const database = openMemoryDatabase();
    database.exec(`
      CREATE TABLE sources (id TEXT PRIMARY KEY, nom TEXT NOT NULL, statut TEXT NOT NULL, note TEXT NOT NULL);
      CREATE TABLE textes (id INTEGER PRIMARY KEY, domaine TEXT NOT NULL, fichier TEXT NOT NULL,
        section TEXT NOT NULL, condition TEXT NOT NULL, ordre INTEGER NOT NULL, langue TEXT NOT NULL,
        dynamique INTEGER NOT NULL, contenu TEXT NOT NULL, source_id TEXT NOT NULL);
      CREATE TABLE calendrier (jour TEXT NOT NULL, ordre INTEGER NOT NULL, fichier TEXT NOT NULL,
        titre TEXT NOT NULL, rang TEXT NOT NULL, PRIMARY KEY (jour, ordre));
      INSERT INTO textes (domaine, fichier, section, condition, ordre, langue, dynamique, contenu, source_id)
        VALUES ('missa', 'Ordo/Ordo', 'texte', '', 0, 'la', 0, 'Linea ordinis.', 'do-latin');
    `);
    const result = readVigiliaDatabase(database);
    expect(result.schemaVersion).toBe(0);
    expect(result.contentFingerprint).toBeNull();
    expect(result.divinumOfficiumCommit).toBeNull();
    expect(result.texts).toMatchObject([
      { file: 'Ordo/Ordo', section: '__preamble', isRenamedPreamble: true },
    ]);
  });

  test('ni « textes » ni « texts » : erreur', () => {
    expect(() => readVigiliaDatabase(openMemoryDatabase())).toThrow(/Schéma inconnu/);
  });
});
