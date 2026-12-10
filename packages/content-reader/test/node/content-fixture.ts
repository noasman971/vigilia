// Petite base de contenu au schéma courant, dans un dossier temporaire. Textes de remplissage et
// en-têtes synthétiques seulement : aucun texte liturgique.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CONTENT_DATABASE_SCHEMA_SQL } from '@vigilia/content-schema';

/** Empreinte écrite dans la base de test. */
export const FIXTURE_FINGERPRINT = `sha256:${'a'.repeat(64)}`;

/** Une ligne de `texts` : domaine, fichier, section, condition, langue, position, dépend du jour, contenu. */
export type FixtureText = readonly [string, string, string, string, string, number, 0 | 1, string];

/**
 * Textes de la base de test. Ordre d'insertion volontairement différent de `position` : la lecture
 * doit trier par `position`.
 */
export const FIXTURE_TEXTS: readonly FixtureText[] = [
  ['missa', 'Sancti/10-07', 'Oratio', 'rubrica 1960', 'la', 4, 0, 'Textus tertius'],
  ['missa', 'Sancti/10-07', 'Oratio', '', 'la', 3, 0, 'Textus secundus'],
  ['missa', 'Sancti/10-07', 'Rank', '', 'la', 0, 0, 'Festum exempli;;Duplex;;5'],
  ['missa', 'Sancti/10-07', 'Rule', '', 'la', 1, 0, 'Gloria\nCredo'],
  ['missa', 'Sancti/10-07', 'Introitus', '', 'la', 2, 0, 'Textus primus'],
  ['missa', 'Sancti/10-07', 'Commemoratio Oratio', '', 'la', 5, 1, '@Sancti/10-07b:Oratio'],
  ['missa', 'Sancti/10-07', 'Introitus', '', 'fr', 2, 0, 'Texte premier'],
  ['horas', 'Sancti/10-07', 'Rank', 'rubrica 1960', 'la', 2, 0, 'Festum;;;;4'],
  ['horas', 'Sancti/10-07', 'Rank', '', 'la', 1, 0, 'Festum exempli;;Duplex;;5'],
  ['horas', 'Sancti/10-07', 'Officium', '', 'la', 0, 0, 'Officium exempli'],
  ['horas', 'Sancti/10-07', 'Lectio4', '', 'la', 3, 0, 'Textus quintus'],
  ['horas', 'Psalterium/Comment', 'Menses', '', 'la', 1, 0, 'Mensis'],
  ['horas', 'Psalterium/Comment', 'Festa', '', 'la', 0, 0, 'Classis prima\nClassis secunda'],
  ['missa', 'Sancti/gallice', 'Rank', '', 'fr', 0, 0, 'Fête;;;;3'],
];

/** Fêtes fixes : mois-jour, position, fichier, titre, rang brut. */
export const FIXTURE_CALENDAR: readonly (readonly [string, number, string, string, string])[] = [
  ['10-07', 1, 'Sancti/10-07b', 'Commemoratio exempli', '1'],
  ['10-07', 0, 'Sancti/10-07', 'Festum exempli', '5'],
  ['01-00', 0, 'Sancti/01-00', 'Festum sine die', '5'],
];

const INSERT_SOURCE = `INSERT INTO sources (id, name, authors, edition, url, license, rights_status, proof,
  digital_file, note) VALUES ('do-latin', 'Source', '["Projet"]', 'Édition', 'https://example.org', 'MIT',
  'licence_ouverte', 'Preuve', 'Fichier', 'Note')`;
const INSERT_TEXT = `INSERT INTO texts (domain, file, section, variant_condition, language, position,
  is_day_dependent, content, source_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'do-latin')`;
const INSERT_ENTRY = `INSERT INTO calendar_entries (month_day, position, file, title, rank, source_id)
  VALUES (?, ?, ?, ?, ?, 'do-latin')`;

/** Dossier temporaire et nettoyage. */
export function createTemporaryDirectory(): { directory: string; remove: () => void } {
  const directory = mkdtempSync(join(tmpdir(), 'vigilia-reader-'));
  return { directory, remove: () => rmSync(directory, { recursive: true, force: true }) };
}

/**
 * Écrit la base de test.
 * @param path Fichier à créer.
 * @param extraSql SQL lancé à la fin (table de plus, autre `user_version`…).
 */
export function writeFixtureDatabase(path: string, extraSql = ''): void {
  const database = new DatabaseSync(path);
  try {
    database.exec(CONTENT_DATABASE_SCHEMA_SQL);
    database.exec(INSERT_SOURCE);
    database
      .prepare("INSERT INTO metadata (name, value) VALUES ('content_fingerprint', ?)")
      .run(FIXTURE_FINGERPRINT);
    const insertText = database.prepare(INSERT_TEXT);
    for (const row of FIXTURE_TEXTS) insertText.run(...row);
    const insertEntry = database.prepare(INSERT_ENTRY);
    for (const row of FIXTURE_CALENDAR) insertEntry.run(...row);
    database.exec(extraSql);
  } finally {
    database.close();
  }
}
