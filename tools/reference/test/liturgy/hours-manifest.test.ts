// Manifeste de l'oracle des heures : ce qui est repris, ce qui est recalculé.
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  findIntactOutput,
  isSameHoursCacheKey,
  listKeptOutputs,
  readHoursManifest,
} from '../../src/liturgy/hours-manifest.ts';
import { HOURS_MANIFEST_FILE_NAME } from '../../src/liturgy/hours-paths.ts';
import { createHoursCacheKey, createMonth, writeMonth } from './hours-fixtures.ts';

let directory = '';
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'vigilia-hours-'));
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

describe('manifeste', () => {
  test('se relit ; un mois ajouté garde les autres', () => {
    writeMonth(directory, '2026-02', createMonth('2026-02'));
    writeMonth(directory, '2027-02', createMonth('2027-02'));
    const manifest = readHoursManifest(directory)!;
    expect(Object.keys(manifest.outputs)).toEqual(['hours-2026-02.jsonl', 'hours-2027-02.jsonl']);
    expect(manifest.outputs['hours-2026-02.jsonl']).toMatchObject({ month: '2026-02', hourCount: 224 });
  });

  test('absent ou d’une autre version : null ; illisible : une erreur qui dit quoi faire', () => {
    expect(readHoursManifest(directory)).toBeNull();
    writeFileSync(join(directory, HOURS_MANIFEST_FILE_NAME), '{"schema":99}');
    expect(readHoursManifest(directory)).toBeNull();
    writeFileSync(join(directory, HOURS_MANIFEST_FILE_NAME), '{');
    expect(() => readHoursManifest(directory)).toThrow(/JSON illisible.*--hours --force/su);
  });

  test('un fichier modifié ou absent n’est pas repris', () => {
    writeMonth(directory, '2026-02', createMonth('2026-02'));
    const { outputs } = readHoursManifest(directory)!;
    const name = 'hours-2026-02.jsonl';
    expect(findIntactOutput(outputs, directory, name)).toEqual(outputs[name]);
    appendFileSync(join(directory, name), '\n');
    expect(findIntactOutput(outputs, directory, name)).toBeNull();
    expect(findIntactOutput(outputs, directory, 'hours-2026-03.jsonl')).toBeNull();
  });

  test('un script ou un sparse-checkout changés changent la clé : aucune sortie n’est gardée', () => {
    writeMonth(directory, '2026-02', createMonth('2026-02'));
    const manifest = readHoursManifest(directory);
    expect(Object.keys(listKeptOutputs(manifest, createHoursCacheKey()))).toHaveLength(1);
    const scripts = { 'perl/fake.pl': `sha256:${'d'.repeat(64)}` };
    expect(listKeptOutputs(manifest, createHoursCacheKey({ scripts }))).toEqual({});
    const sparseCheckoutPatterns = ['/web/www/horas/Latin/', '/web/www/horas/Ordinarium/'];
    expect(listKeptOutputs(manifest, createHoursCacheKey({ sparseCheckoutPatterns }))).toEqual({});
    expect(listKeptOutputs(null, createHoursCacheKey())).toEqual({});
  });

  test('l’ordre des champs de la clé ne compte pas, celui des motifs si', () => {
    const key = createHoursCacheKey();
    const reversed = Object.fromEntries(Object.entries(key).reverse()) as typeof key;
    expect(isSameHoursCacheKey(key, reversed)).toBe(true);
    const patterns = (...sparseCheckoutPatterns: string[]) => ({ ...key, sparseCheckoutPatterns });
    expect(isSameHoursCacheKey(patterns('a', 'b'), patterns('b', 'a'))).toBe(false);
  });
});
