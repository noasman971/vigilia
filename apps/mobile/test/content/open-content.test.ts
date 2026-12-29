// Ouverture d'une base de contenu, sur une petite base en mémoire (`node:sqlite`). Aucun texte liturgique.
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, test, vi } from 'vitest';
import {
  CONTENT_DATABASE_SCHEMA_SQL,
  CONTENT_DATABASE_SCHEMA_VERSION,
} from '@vigilia/content-schema/database-schema';
import { createOpenContent } from '../../src/content/open-content.ts';
import { createNodeConnection } from '../node-connection.ts';

const FINGERPRINT = `sha256:${'0'.repeat(64)}`;

function createDatabase(version = CONTENT_DATABASE_SCHEMA_VERSION): DatabaseSync {
  const database = new DatabaseSync(':memory:');
  database.exec(`${CONTENT_DATABASE_SCHEMA_SQL};
    INSERT INTO metadata (name, value) VALUES ('content_fingerprint', '${FINGERPRINT}');
    PRAGMA user_version = ${version};`);
  return database;
}

describe('createOpenContent', () => {
  test('rend le calendrier, les textes et l’empreinte', () => {
    const content = createOpenContent(createNodeConnection(createDatabase()), 'essai.db');
    expect(content.fingerprint).toBe(FINGERPRINT);
    expect(content.data.schemaVersion).toBe(CONTENT_DATABASE_SCHEMA_VERSION);
    expect(content.texts.findVariants('missa', 'Sancti/10-07', 'Introitus', 'la')).toEqual([]);
    content.close();
  });

  test('ne prépare une requête qu’une fois', () => {
    const connection = createNodeConnection(createDatabase());
    const prepare = vi.spyOn(connection, 'prepareSync');
    const { rows } = createOpenContent(connection, 'essai.db');
    prepare.mockClear();
    const sql = 'SELECT value FROM metadata WHERE name = ?';
    expect(rows.all(sql, 'content_fingerprint')).toHaveLength(1);
    expect(rows.all(sql, 'autre')).toHaveLength(0);
    expect(prepare).toHaveBeenCalledOnce();
  });

  test('refuse toute écriture', () => {
    const { rows } = createOpenContent(createNodeConnection(createDatabase()), 'essai.db');
    expect(() => rows.all('DELETE FROM metadata')).toThrow(/readonly/);
  });

  test('refuse un autre schéma, et ferme la connexion', () => {
    const database = createDatabase(1);
    expect(() => createOpenContent(createNodeConnection(database), 'vieille.db')).toThrow(
      /schéma 1, attendu : 2 \(vieille\.db\)/,
    );
    expect(() => database.exec('SELECT 1')).toThrow(/not open/);
  });

  test('refuse une base vide, celle que SQLite crée si le fichier manque', () => {
    const connection = createNodeConnection(new DatabaseSync(':memory:'));
    expect(() => createOpenContent(connection, 'vide.db')).toThrow(/schéma 0/);
  });
});
