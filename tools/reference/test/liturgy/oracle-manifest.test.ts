// Manifeste et cache de l'oracle, avec des fichiers factices dans un dossier temporaire.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { computeSha256Label } from '../../src/liturgy/oracle-fingerprints.ts';
import {
  buildOracleManifest,
  computeOracleCacheKey,
  findReusableOutput,
  isSameOracleCacheKey,
  ORACLE_MANIFEST_SCHEMA_VERSION,
  readOracleManifest,
  readSparseCheckoutPatterns,
  writeOracleManifest,
  type OracleCacheKey,
  type OracleManifestOutput,
} from '../../src/liturgy/oracle-manifest.ts';

const MANIFEST = 'oracle-manifest.json';
let directory = '';
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'vigilia-manifest-'));
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

function createKey(overrides: Partial<OracleCacheKey> = {}): OracleCacheKey {
  return {
    divinumOfficiumCommit: 'c'.repeat(40),
    sparseCheckoutPatterns: ['/*', '!/*/', '/web/www/missa/Latin/'],
    scripts: { 'tools/reference/perl/liturgy-oracle.pl': `sha256:${'1'.repeat(64)}` },
    perlVersion: 'v5.38.2',
    platform: 'win32-x64',
    ...overrides,
  };
}

function writeOutput(fileName: string, content: string, year: number | null): OracleManifestOutput {
  writeFileSync(join(directory, fileName), content);
  return {
    kind: 'horas',
    year,
    sha256: computeSha256Label(content),
    unitCount: 1,
    diagnostics: { units: 1 },
  };
}

describe('computeOracleCacheKey', () => {
  test('empreinte de chaque script, scripts triés par nom affiché', () => {
    writeFileSync(join(directory, 'b.pl'), 'print 2;\n');
    writeFileSync(join(directory, 'a.pl'), 'print 1;\n');
    const key = computeOracleCacheKey({
      divinumOfficiumCommit: 'c'.repeat(40),
      sparseCheckoutPatterns: null,
      perlVersion: 'v5.38.2',
      platform: 'linux-x64',
      scripts: { 'z/b.pl': join(directory, 'b.pl'), 'z/a.pl': join(directory, 'a.pl') },
    });
    expect(Object.keys(key.scripts)).toEqual(['z/a.pl', 'z/b.pl']);
    expect(key.scripts['z/a.pl']).toBe(computeSha256Label('print 1;\n'));
  });

  test('deux clés ne sont égales que si tout est égal', () => {
    expect(isSameOracleCacheKey(createKey(), createKey())).toBe(true);
    expect(isSameOracleCacheKey(createKey(), createKey({ perlVersion: 'v5.40.0' }))).toBe(false);
    expect(isSameOracleCacheKey(createKey(), createKey({ platform: 'linux-x64' }))).toBe(false);
    const withFrench = ['/*', '!/*/', '/web/www/missa/Latin/', '/web/www/missa/Francais/'];
    expect(isSameOracleCacheKey(createKey(), createKey({ sparseCheckoutPatterns: withFrench }))).toBe(false);
    expect(isSameOracleCacheKey(createKey(), createKey({ sparseCheckoutPatterns: null }))).toBe(false);
  });
});

describe('readSparseCheckoutPatterns', () => {
  test('motifs dans l’ordre du fichier, sans lignes vides ni commentaires ; fichier absent : null', () => {
    expect(readSparseCheckoutPatterns(directory)).toBeNull();
    mkdirSync(join(directory, '.git', 'info'), { recursive: true });
    const lines = ['# commentaire', '/*', '!/*/', '', '  /web/www/missa/Latin/  ', '/LICENSE', ''];
    // Fins de ligne Windows (CR LF) : un clone sous Windows peut les écrire ainsi.
    writeFileSync(
      join(directory, '.git', 'info', 'sparse-checkout'),
      lines.join(String.fromCharCode(13, 10)),
    );
    expect(readSparseCheckoutPatterns(directory)).toEqual([
      '/*',
      '!/*/',
      '/web/www/missa/Latin/',
      '/LICENSE',
    ]);
  });
});

describe('findReusableOutput', () => {
  test('même clé, sortie notée, fichier inchangé : reprise', () => {
    const output = writeOutput('horas-2026.jsonl', '{}\n', 2026);
    const manifest = buildOracleManifest(createKey(), null, new Map([['horas-2026.jsonl', output]]));
    expect(findReusableOutput(manifest, createKey(), directory, 'horas-2026.jsonl')).toEqual(output);
  });

  test('autre clé, fichier modifié ou absent, sortie non notée : recalcul', () => {
    const output = writeOutput('horas-2026.jsonl', '{}\n', 2026);
    const manifest = buildOracleManifest(createKey(), null, new Map([['horas-2026.jsonl', output]]));
    expect(
      findReusableOutput(manifest, createKey({ perlVersion: 'v5.40.0' }), directory, 'horas-2026.jsonl'),
    ).toBeNull();
    expect(findReusableOutput(manifest, createKey(), directory, 'missa-2026.jsonl')).toBeNull();
    expect(findReusableOutput(null, createKey(), directory, 'horas-2026.jsonl')).toBeNull();
    writeFileSync(join(directory, 'horas-2026.jsonl'), '{"x":1}\n');
    expect(findReusableOutput(manifest, createKey(), directory, 'horas-2026.jsonl')).toBeNull();
    rmSync(join(directory, 'horas-2026.jsonl'));
    expect(findReusableOutput(manifest, createKey(), directory, 'horas-2026.jsonl')).toBeNull();
  });
});

describe('buildOracleManifest', () => {
  test('garde les sorties précédentes de même clé, trie les noms, liste les années', () => {
    const old = writeOutput('horas-2025.jsonl', '{}\n', 2025);
    const previous = buildOracleManifest(createKey(), null, new Map([['horas-2025.jsonl', old]]));
    const fresh = writeOutput('horas-2027.jsonl', '{}\n', 2027);
    const table = { ...writeOutput('transfer-tables.json', '{}\n', null), kind: 'transfer-tables' as const };
    const manifest = buildOracleManifest(
      createKey(),
      previous,
      new Map([
        ['transfer-tables.json', table],
        ['horas-2027.jsonl', fresh],
      ]),
    );
    expect(Object.keys(manifest.outputs)).toEqual([
      'horas-2025.jsonl',
      'horas-2027.jsonl',
      'transfer-tables.json',
    ]);
    expect(manifest.years).toEqual([2025, 2027]);
  });

  test('clé changée : les sorties précédentes ne sont plus notées', () => {
    const old = writeOutput('horas-2025.jsonl', '{}\n', 2025);
    const previous = buildOracleManifest(createKey(), null, new Map([['horas-2025.jsonl', old]]));
    const manifest = buildOracleManifest(createKey({ platform: 'linux-x64' }), previous, new Map());
    expect(manifest.outputs).toEqual({});
    expect(manifest.years).toEqual([]);
  });

  test('écrit puis relu à l’identique ; absent : null ; invalide : erreur', () => {
    const manifest = buildOracleManifest(createKey(), null, new Map());
    writeOracleManifest(directory, MANIFEST, manifest);
    expect(readOracleManifest(directory, MANIFEST)).toEqual(manifest);
    expect(readOracleManifest(directory, 'absent.json')).toBeNull();
    writeFileSync(join(directory, MANIFEST), `{"schema":${ORACLE_MANIFEST_SCHEMA_VERSION}}`);
    expect(() => readOracleManifest(directory, MANIFEST)).toThrow(/invalide/u);
    writeFileSync(join(directory, MANIFEST), '{');
    expect(() => readOracleManifest(directory, MANIFEST)).toThrow(/JSON illisible/u);
  });

  test('manifeste d’une autre version du format : ignoré (tout sera recalculé)', () => {
    const { sparseCheckoutPatterns, ...oldKey } = createKey();
    expect(sparseCheckoutPatterns).not.toBeNull();
    const old = { schema: 1, cacheKey: oldKey, years: [], outputs: {} };
    writeFileSync(join(directory, MANIFEST), JSON.stringify(old));
    expect(readOracleManifest(directory, MANIFEST)).toBeNull();
  });
});
