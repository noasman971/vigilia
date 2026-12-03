// Tests de la base publique construite (npm run test:contenu).
// Repris de socle-liturgique/test/socle.test.ts. Ils exigent content/build/public.sqlite :
// sans elle, ce fichier échoue avec un message qui dit comment la construire.
import { existsSync } from 'node:fs';
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite';
import { afterAll, describe, expect, test } from 'vitest';
import { PUBLISHABLE_RIGHTS_STATUSES } from '@vigilia/content-schema';
import { DEFAULT_CONTENT_PATHS } from '../src/paths.ts';

/** Chiffres de l'import au commit épinglé de Divinum Officium (socle-liturgique, 1er décembre 2026). */
const EXPECTED_LATIN_TEXT_COUNT = 36_982;
const EXPECTED_DAY_DEPENDENT_LATIN_TEXT_COUNT = 205;
const EXPECTED_CALENDAR_DAY_COUNT = 280;

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
afterAll(() => database.close());

function readRow(sql: string, ...parameters: string[]): Record<string, SQLOutputValue> | undefined {
  return database.prepare(sql).get(...parameters);
}

function countRows(sql: string, ...parameters: string[]): number {
  return Number(readRow(sql, ...parameters)?.n);
}

function readLatinText(domain: string, file: string, section: string): string {
  const row = readRow(
    "SELECT contenu FROM textes WHERE domaine=? AND fichier=? AND section=? AND langue='la'",
    domain,
    file,
    section,
  );
  return String(row?.contenu);
}

describe('base publique', () => {
  test('aucun texte aux droits non clarifiés, aucun texte français', () => {
    const placeholders = PUBLISHABLE_RIGHTS_STATUSES.map(() => '?').join(',');
    const sql = `SELECT count(*) n FROM textes t JOIN sources s ON s.id=t.source_id
      WHERE s.statut NOT IN (${placeholders})`;
    expect(countRows(sql, ...PUBLISHABLE_RIGHTS_STATUSES)).toBe(0);
    expect(countRows("SELECT count(*) n FROM textes WHERE langue='fr'")).toBe(0);
  });

  test('mêmes chiffres que le socle : textes latins, textes dépendant du jour, jours au calendrier', () => {
    expect(countRows("SELECT count(*) n FROM textes WHERE langue='la'")).toBe(EXPECTED_LATIN_TEXT_COUNT);
    expect(countRows("SELECT count(*) n FROM textes WHERE langue='la' AND dynamique=1")).toBe(
      EXPECTED_DAY_DEPENDENT_LATIN_TEXT_COUNT,
    );
    expect(countRows('SELECT count(DISTINCT jour) n FROM calendrier')).toBe(EXPECTED_CALENDAR_DAY_COUNT);
  });

  test('calendrier 1960 : 7 octobre, Notre-Dame du Rosaire', () => {
    const day = readRow("SELECT * FROM calendrier WHERE jour='10-07' AND ordre=0");
    expect(day?.fichier).toBe('Sancti/10-07');
    expect(day?.titre).toBe('Festum Beatae Mariae Virginis a Rosario');
  });

  test('messe du 7 octobre : introït et évangile par renvoi', () => {
    expect(readLatinText('missa', 'Sancti/10-07', 'Introitus')).toMatch(/Gaudeámus omnes in Dómino/);
    expect(readLatinText('missa', 'Sancti/10-07', 'Evangelium')).not.toMatch(/@|⟦/);
  });

  test('fêtes du calendrier : pas de renvoi cassé', () => {
    const sql = `SELECT count(*) n FROM textes t JOIN calendrier c ON c.fichier=t.fichier
      WHERE t.contenu LIKE '%⟦manquant%'`;
    expect(countRows(sql)).toBe(0);
  });
});
