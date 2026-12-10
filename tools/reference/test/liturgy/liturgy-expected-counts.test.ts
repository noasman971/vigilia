// Nombres attendus de la comparaison liturgique : schéma, comparaison feuille par feuille, fichier.
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  compareLiturgyExpectedCounts,
  describeLiturgyExpectedCountMismatch,
  listActiveFamilies,
  liturgyExpectedCountsSchema,
  readLiturgyExpectedCounts,
  writeLiturgyExpectedCounts,
} from '../../src/liturgy/liturgy-expected-counts.ts';
import {
  createFixtureExpectedCounts,
  createFixturePaths,
  readJson,
  removeFixturePaths,
} from './liturgy-fixtures.ts';

afterEach(removeFixturePaths);

describe('schéma', () => {
  it('accepte les nombres de départ', () => {
    expect(liturgyExpectedCountsSchema.safeParse(createFixtureExpectedCounts(2030)).success).toBe(true);
  });

  it('refuse une famille inconnue, une plage qui n’est pas faite d’années entières, un tableau', () => {
    const counts = createFixtureExpectedCounts(2030);
    const cases = [
      { ...counts, comparedKeys: { 'horas.gloria': 'active' } },
      { ...counts, comparedKeys: ['horas.winner'] },
      { ...counts, range: { ...counts.range, last: '2030-06-30' } },
      { ...counts, platformDependentDays: ['2030-01-01'] },
      { ...counts, policies: { fidelity: 'current', settings: 'current' } },
    ];
    for (const value of cases) expect(liturgyExpectedCountsSchema.safeParse(value).success).toBe(false);
  });
});

describe('compareLiturgyExpectedCounts', () => {
  it('rend chaque feuille qui diffère, la plateforme exceptée', () => {
    const expected = createFixtureExpectedCounts(2030);
    const measured = createFixtureExpectedCounts(2030);
    measured.range.days = 3;
    measured.oracleFingerprints.platform = 'autre';
    measured.oracleFingerprints.outputs = { 'horas-2030.jsonl': `sha256:${'0'.repeat(64)}` };
    const mismatches = compareLiturgyExpectedCounts(expected, measured);
    expect(mismatches.map(describeLiturgyExpectedCountMismatch)).toEqual([
      `oracleFingerprints.outputs.horas-2030.jsonl : attendu absent, mesuré "sha256:${'0'.repeat(64)}"`,
      'range.days : attendu 0, mesuré 3',
    ]);
  });

  it('rien quand tout est égal', () => {
    expect(
      compareLiturgyExpectedCounts(createFixtureExpectedCounts(2030), createFixtureExpectedCounts(2030)),
    ).toEqual([]);
  });
});

describe('fichier', () => {
  it('écrit puis relit le même contenu ; liste les familles actives dans l’ordre des rapports', () => {
    const path = join(createFixturePaths().root, 'counts.json');
    const counts = createFixtureExpectedCounts(2030);
    counts.comparedKeys = { 'missa.gloria': 'active', 'horas.winner': 'active' };
    writeLiturgyExpectedCounts(path, counts);
    expect(readLiturgyExpectedCounts(path)).toEqual(counts);
    expect(readJson(path)).toEqual(counts);
    expect(listActiveFamilies(counts)).toEqual(['horas.winner', 'missa.gloria']);
  });

  it('refuse un fichier absent', () => {
    expect(() => readLiturgyExpectedCounts(join(createFixturePaths().root, 'absent.json'))).toThrow(
      /absent/u,
    );
  });
});
