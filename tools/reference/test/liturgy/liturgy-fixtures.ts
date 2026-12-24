// Dossiers factices pour la comparaison liturgique : oracle (sorties, manifeste, tables, remplacements),
// base SQLite minimale, fichiers versionnés. Aucun texte liturgique : des noms inventés et « Textus ».
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { computeSha256Label } from '../../src/liturgy/oracle-fingerprints.ts';
import type {
  MassDayLine,
  OfficeDayLine,
  OracleOutputKind,
  OrdinaryOutputLine,
  ProperLine,
} from '../../src/liturgy/oracle-line.ts';
import {
  ORACLE_MANIFEST_SCHEMA_VERSION,
  type OracleManifest,
  type OracleManifestOutput,
} from '../../src/liturgy/oracle-manifest.ts';
import type { LiturgyExpectedCounts } from '../../src/liturgy/liturgy-expected-counts.ts';
import { ORDINARY_ZERO_DIAGNOSTICS } from '../../src/liturgy/run-oracle.ts';
import { toCanonicalJson } from './oracle-fixtures.ts';

/** Commit factice de Divinum Officium. */
export const FIXTURE_COMMIT = 'a'.repeat(40);

/** Plateforme factice de l'oracle. */
export const FIXTURE_PLATFORM = 'test-x64';

/** Remplacement factice du temporal (une ligne de `Generale.txt` inventée). */
export const FIXTURE_SUBSTITUTION = { line: 7, from: 'Tempora/Fict1-0', to: 'Tempora/Fict1-0r' };

/** Lignes d'une année factice. */
export type FixtureYear = {
  year: number;
  office: OfficeDayLine[];
  masses: MassDayLine[];
  propers: ProperLine[];
  /** Lignes de l'ordinaire (`createOrdinaryLines`) ; sans elles, la sortie n'est pas écrite. */
  ordinary?: OrdinaryOutputLine[];
};

/** Dossiers d'un essai. */
export type FixturePaths = {
  root: string;
  oracle: string;
  output: string;
  base: string;
  classifications: string;
  expectedCounts: string;
};

/** Dossiers temporaires créés, ôtés par `removeFixturePaths`. */
const createdRoots: string[] = [];

/** Ôte les dossiers temporaires créés (à appeler dans `afterEach`). */
export function removeFixturePaths(): void {
  for (const root of createdRoots.splice(0)) rmSync(root, { recursive: true, force: true });
}

/** Crée un dossier temporaire et ses sous-dossiers. */
export function createFixturePaths(): FixturePaths {
  const root = mkdtempSync(join(tmpdir(), 'vigilia-liturgy-'));
  createdRoots.push(root);
  const oracle = join(root, 'oracle');
  mkdirSync(oracle);
  return {
    root,
    oracle,
    output: join(root, 'reports'),
    base: join(root, 'public.sqlite'),
    classifications: join(root, 'liturgy-classifications.json'),
    expectedCounts: join(root, 'liturgy-expected-counts.json'),
  };
}

function writeAnnualOutput(
  directory: string,
  fileName: string,
  lines: readonly unknown[],
): [string, OracleManifestOutput] {
  const content = lines.map((line) => `${toCanonicalJson(line)}\n`).join('');
  writeFileSync(join(directory, fileName), content);
  const [kind, year] = fileName.replace('.jsonl', '').split('-') as [OracleOutputKind, string];
  const diagnostics: Record<string, number> = Object.fromEntries(
    ORDINARY_ZERO_DIAGNOSTICS.map((name) => [name, 0]),
  );
  // Ordinaire : une unité par messe, ni les définitions ni les prières.
  const units = kind === 'ordinary' ? lines.filter((line) => 'date' in (line as object)) : lines;
  diagnostics.units = units.length;
  return [
    fileName,
    { kind, year: Number(year), sha256: computeSha256Label(content), unitCount: units.length, diagnostics },
  ];
}

function writeSideFiles(directory: string): void {
  const tables = { schema: 1, version: 'Rubrics 1960 - 1960', type: 'Transfer', tables: [] };
  writeFileSync(join(directory, 'transfer-tables.json'), `${JSON.stringify(tables)}\n`);
  const substitutions = {
    schema: 1,
    source: 'web/www/Tabulae/Tempora/Generale.txt',
    divinumOfficiumCommit: FIXTURE_COMMIT,
    version: 'Rubrics 1960 - 1960',
    substitutions: [FIXTURE_SUBSTITUTION],
    excluded: [],
  };
  writeFileSync(join(directory, 'temporal-substitutions-1960.json'), `${JSON.stringify(substitutions)}\n`);
}

/**
 * Écrit les sorties de l'oracle et leur manifeste.
 * @param directory Dossier de l'oracle.
 * @param years Années factices.
 */
export function writeFixtureOracle(directory: string, years: readonly FixtureYear[]): void {
  const outputs = years.flatMap((data) => [
    writeAnnualOutput(directory, `horas-${data.year}.jsonl`, data.office),
    writeAnnualOutput(directory, `missa-${data.year}.jsonl`, data.masses),
    writeAnnualOutput(directory, `propers-${data.year}.jsonl`, data.propers),
    ...(data.ordinary === undefined
      ? []
      : [writeAnnualOutput(directory, `ordinary-${data.year}.jsonl`, data.ordinary)]),
  ]);
  writeSideFiles(directory);
  const manifest: OracleManifest = {
    schema: ORACLE_MANIFEST_SCHEMA_VERSION,
    cacheKey: {
      divinumOfficiumCommit: FIXTURE_COMMIT,
      sparseCheckoutPatterns: null,
      scripts: {},
      perlVersion: 'v5.0.0',
      platform: FIXTURE_PLATFORM,
    },
    years: years.map((data) => data.year),
    outputs: Object.fromEntries(outputs),
  };
  writeFileSync(join(directory, 'oracle-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

/**
 * Base minimale : version, métadonnées, et la table des remplacements au schéma 2.
 * @param path Chemin de la base.
 * @param version 1 (sans `temporal_substitutions`) ou 2 (avec).
 * @param commit Commit noté dans `metadata`.
 * @param substitutions Remplacements écrits au schéma 2 ; par défaut, celui de l'oracle factice.
 */
export function writeFixtureDatabase(
  path: string,
  version: 1 | 2,
  commit = FIXTURE_COMMIT,
  substitutions: readonly { from: string; to: string }[] = [FIXTURE_SUBSTITUTION],
): void {
  const database = new DatabaseSync(path);
  database.exec(`PRAGMA user_version = ${version}`);
  database.exec('CREATE TABLE metadata (name TEXT PRIMARY KEY, value TEXT NOT NULL)');
  database.prepare('INSERT INTO metadata (name, value) VALUES (?, ?)').run('divinum_officium_commit', commit);
  if (version === 2) {
    database.exec(`CREATE TABLE temporal_substitutions (from_file TEXT PRIMARY KEY NOT NULL,
      to_file TEXT NOT NULL, source_id TEXT NOT NULL) STRICT`);
    const insert = database.prepare(
      "INSERT INTO temporal_substitutions (from_file, to_file, source_id) VALUES (?, ?, 'do-latin')",
    );
    for (const substitution of substitutions) insert.run(substitution.from, substitution.to);
  }
  database.close();
}

/**
 * Nombres attendus de départ pour une année factice, sans clé active.
 * @param year Année.
 */
export function createFixtureExpectedCounts(year: number): LiturgyExpectedCounts {
  return {
    range: { first: `${year}-01-01`, last: `${year}-12-31`, days: 0, masses: 0, properSections: 0 },
    policies: { fidelity: 'divinum-officium', settings: 'current' },
    comparedKeys: {},
    keys: {},
    oracleConsistency: { laudesEqualsMass: 0 },
    decisionDisagreements: {},
    pendingR1: 0,
    oracleFingerprints: { platform: FIXTURE_PLATFORM, divinumOfficiumCommit: FIXTURE_COMMIT, outputs: {} },
    platformDependentDays: {},
    transferTables: { tables: 0, compared: 0, identical: 0 },
  };
}

/** Écrit un fichier JSON (indentation de deux espaces). */
export function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** Lit un fichier JSON. */
export function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}
