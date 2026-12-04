// Schéma SQLite version 1 : contraintes, clé étrangère, vue de provenance. Base en mémoire.
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  CONTENT_DATABASE_SCHEMA_SQL,
  CONTENT_DATABASE_SCHEMA_VERSION,
  CONTENT_METADATA_NAMES,
} from '@vigilia/content-schema';

let database: DatabaseSync;

const INSERT_SOURCE = `INSERT INTO sources (id, name, authors, edition, url, license, rights_status, proof,
  digital_file, note, reviewer, reviewed_on) VALUES (?, 'Nom', ?, 'Édition', 'https://example.org', 'MIT', ?,
  'Preuve', 'Fichier', 'Note', ?, ?)`;

const INSERT_TEXT = `INSERT INTO texts (domain, file, section, variant_condition, language, position,
  is_day_dependent, content, source_id, reviewer, reviewed_on) VALUES (?, 'Sancti/10-07', ?, '', ?, 0, 0, ?, ?, ?, ?)`;

type SourceRow = {
  id?: string;
  authors?: string;
  status?: string;
  reviewer?: string | null;
  reviewedOn?: string | null;
};

function insertSource(row: SourceRow = {}): void {
  database
    .prepare(INSERT_SOURCE)
    .run(
      row.id ?? 'do-latin',
      row.authors ?? '["Projet"]',
      row.status ?? 'licence_ouverte',
      row.reviewer ?? null,
      row.reviewedOn ?? null,
    );
}

type TextRow = {
  domain?: string;
  section?: string;
  language?: string;
  content?: string;
  sourceId?: string;
  reviewer?: string | null;
  reviewedOn?: string | null;
};

function insertText(row: TextRow = {}): void {
  database
    .prepare(INSERT_TEXT)
    .run(
      row.domain ?? 'missa',
      row.section ?? 'Introitus',
      row.language ?? 'la',
      row.content ?? 'Verba exempli.',
      row.sourceId ?? 'do-latin',
      row.reviewer ?? null,
      row.reviewedOn ?? null,
    );
}

beforeEach(() => {
  database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON;');
  database.exec(CONTENT_DATABASE_SCHEMA_SQL);
});

afterEach(() => database.close());

describe('schéma version 1', () => {
  test('le SQL s’exécute et fixe user_version', () => {
    expect(CONTENT_DATABASE_SCHEMA_VERSION).toBe(1);
    expect(database.prepare('PRAGMA user_version').get()?.user_version).toBe(1);
    const names = database
      .prepare("SELECT name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((row) => row.name);
    expect(names).toEqual([
      'calendar_entries',
      'metadata',
      'sources',
      'text_provenance',
      'texts',
      'texts_by_source',
    ]);
    expect(CONTENT_METADATA_NAMES).toHaveLength(9);
  });

  test('accepte une source et un texte valides', () => {
    insertSource();
    insertText();
    expect(database.prepare('SELECT count(*) AS n FROM texts').get()?.n).toBe(1);
  });

  test.each<[string, () => void]>([
    ['clé en double', () => insertText()],
    ['domaine inconnu', () => insertText({ domain: 'rituale', section: 'Autre' })],
    // trim() de SQLite n'ôte que les espaces : le constructeur écarte les sections vides avant.
    ['contenu vide', () => insertText({ section: 'Autre', content: '   ' })],
    ['source inconnue', () => insertText({ section: 'Autre', sourceId: 'inconnue' })],
    ['relecteur sans date', () => insertText({ section: 'Autre', reviewer: 'Relecteur A' })],
    [
      'date mal formée',
      () => insertText({ section: 'Autre', reviewer: 'Relecteur A', reviewedOn: '01/12/2026' }),
    ],
    ['langue mal formée', () => insertText({ section: 'Autre', language: 'latin' })],
  ])('texte refusé : %s', (_case, insert) => {
    insertSource();
    insertText();
    expect(insert).toThrow();
  });

  test.each<[string, SourceRow]>([
    ['statut inconnu', { id: 'autre', status: 'probablement_libre' }],
    ['auteurs non JSON', { id: 'autre', authors: 'Projet' }],
    ['auteurs JSON mais pas un tableau', { id: 'autre', authors: '"Projet"' }],
    ['relecteur sans date', { id: 'autre', reviewer: 'Relecteur A' }],
  ])('source refusée : %s', (_case, row) => {
    expect(() => insertSource(row)).toThrow();
  });

  test('jour du calendrier mal formé refusé', () => {
    insertSource();
    const insert = database.prepare(
      "INSERT INTO calendar_entries (month_day, position, file, title, rank, source_id) VALUES (?, 0, 'Sancti/10-07', 'Titulus', '5', 'do-latin')",
    );
    insert.run('10-07');
    expect(() => insert.run('2026-10-07')).toThrow();
    expect(() => insert.run('13-40')).toThrow();
  });

  test('la vue sépare la relecture du texte et celle de la fiche', () => {
    insertSource({ reviewer: 'Relecteur de la fiche', reviewedOn: '2026-12-01' });
    insertText();
    insertText({ section: 'Oratio', reviewer: 'Relecteur du texte', reviewedOn: '2026-12-02' });

    const rows = database
      .prepare(
        'SELECT section, text_reviewer, text_reviewed_on, source_reviewer, source_reviewed_on FROM text_provenance ORDER BY section',
      )
      .all();

    expect(rows).toEqual([
      {
        section: 'Introitus',
        text_reviewer: null,
        text_reviewed_on: null,
        source_reviewer: 'Relecteur de la fiche',
        source_reviewed_on: '2026-12-01',
      },
      {
        section: 'Oratio',
        text_reviewer: 'Relecteur du texte',
        text_reviewed_on: '2026-12-02',
        source_reviewer: 'Relecteur de la fiche',
        source_reviewed_on: '2026-12-01',
      },
    ]);
  });
});
