// Nombres attendus (tools/reference/expected-counts.json) : schéma strict, mesure, comparaison, fichier.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import type { ComparableText } from '@vigilia/content-builder';
import { MISSING_REFERENCE_MARKER_PREFIX } from '@vigilia/content-schema';
import {
  compareExpectedCounts,
  describeExpectedCountMismatch,
  measureExpectedCounts,
  parseExpectedCounts,
  readExpectedCounts,
  writeExpectedCounts,
  type ExpectedCounts,
} from '../src/expected-counts.ts';
import { FIDELITY_SCOPES, FIDELITY_STATUSES, compareWithReference } from '../src/fidelity-comparison.ts';
import { EXPECTED_COUNTS_PATH } from '../src/paths.ts';
import { NO_EXCLUSIONS, createReference, createText } from './fixtures.ts';

const MARKED_CONTENT = `Verba exempli.
${MISSING_REFERENCE_MARKER_PREFIX}Commune/C9:Oratio⟧`;

const entries = compareWithReference({
  referenceSections: [
    createReference('Sancti/10-07', 'Oratio'),
    createReference('Psalterium/Psalmi/Psalm1', '__preamble', 'alpha', 'horas'),
    createReference('Sancti/10-07', 'Deest', 'Commune/C9:Oratio is missing!'),
  ],
  vigiliaTexts: [
    createText({ file: 'Sancti/10-07', section: 'Oratio', variantCondition: 'tempore paschali' }),
    createText({ file: 'Sancti/10-07', section: 'Nova' }),
    createText({ file: 'Sancti/10-07', section: 'Deest', content: MARKED_CONTENT }),
    createText({
      file: 'Sancti/10-08',
      section: 'Nova',
      content: MARKED_CONTENT,
      variantCondition: 'feria 7',
    }),
  ],
  exclusions: NO_EXCLUSIONS,
});

const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

function createTemporaryDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), 'vigilia-expected-counts-'));
  temporaryDirectories.push(directory);
  return directory;
}

describe('measureExpectedCounts', () => {
  test('chaque périmètre, chaque statut, les deux sous-comptes', () => {
    const counts = measureExpectedCounts(entries);
    expect(Object.keys(counts.scopes)).toEqual(FIDELITY_SCOPES.map((definition) => definition.scope));
    const propers = counts.scopes['propers-and-commons'];
    expect(Object.keys(propers.statusCounts)).toEqual([...FIDELITY_STATUSES]);
    expect(propers.statusCounts.identical).toBe(1);
    expect(propers.statusCounts['absent-from-reference']).toBe(2);
    expect(propers.conditionalIdenticalCount).toBe(1);
    // Textes de Vigilia par statut de leur clé : notre côté, même quand Divinum Officium ne rend rien.
    expect(propers.vigiliaTextCounts).toMatchObject({
      'reported-missing-by-reference': 1,
      'absent-from-reference': 2,
      identical: 1,
    });
    expect(counts.scopes.psalter.vigiliaTextCounts['missing-from-vigilia']).toBe(0);
    // Clé, condition, statut ; aucun texte. Rangés par clé.
    expect(propers.uncomparedMissingMarkerTexts).toEqual({
      'missa/Sancti/10-07 [Deest]': 'reported-missing-by-reference',
      'missa/Sancti/10-08 [Nova] (feria 7)': 'absent-from-reference',
    });
    expect(JSON.stringify(counts)).not.toContain('Verba');
    expect(counts.scopes.psalter.uncomparedMissingMarkerTexts).toEqual({});
    expect(counts.scopes.psalter.statusCounts['missing-from-vigilia']).toBe(1);
    expect(counts.scopes.other.statusCounts.identical).toBe(0);
  });
});

describe('compareExpectedCounts', () => {
  test('égalité : aucun écart ; chaque nombre changé est nommé', () => {
    const measured = measureExpectedCounts(entries);
    expect(compareExpectedCounts(measured, measured)).toEqual([]);
    const expected: ExpectedCounts = structuredClone(measured);
    expected.scopes.psalter.statusCounts['missing-from-vigilia'] = 3;
    expected.scopes['propers-and-commons'].conditionalIdenticalCount = 0;
    const mismatches = compareExpectedCounts(expected, measured);
    expect(mismatches).toEqual([
      { scope: 'psalter', name: 'statusCounts.missing-from-vigilia', expected: 3, measured: 1 },
      { scope: 'propers-and-commons', name: 'conditionalIdenticalCount', expected: 0, measured: 1 },
    ]);
    expect(mismatches.map(describeExpectedCountMismatch)).toEqual([
      'psalter statusCounts.missing-from-vigilia : attendu 3, mesuré 1',
      'propers-and-commons conditionalIdenticalCount : attendu 0, mesuré 1',
    ]);
  });

  test('texte retiré d’une clé unresolved-by-reference : statuts inchangés, écart signalé', () => {
    const referenceSections = [
      createReference('Tempora/Nat29', 'Commemoratio 2', '@Sancti/12-26:Octava', 'horas'),
    ];
    const vigiliaText = createText({ domain: 'horas', file: 'Tempora/Nat29', section: 'Commemoratio 2' });
    const measure = (vigiliaTexts: ComparableText[]) =>
      measureExpectedCounts(
        compareWithReference({ referenceSections, vigiliaTexts, exclusions: NO_EXCLUSIONS }),
      );
    const expected = measure([vigiliaText]);
    const measured = measure([]);
    expect(measured.scopes['propers-and-commons'].statusCounts).toEqual(
      expected.scopes['propers-and-commons'].statusCounts,
    );
    expect(compareExpectedCounts(expected, measured).map(describeExpectedCountMismatch)).toEqual([
      'propers-and-commons vigiliaTextCounts.unresolved-by-reference : attendu 1, mesuré 0',
    ]);
  });

  test('textes marqués : une marque déplacée d’un texte à un autre est signalée, même nombre', () => {
    const measured = measureExpectedCounts(entries);
    const expected: ExpectedCounts = structuredClone(measured);
    const marked = expected.scopes['propers-and-commons'].uncomparedMissingMarkerTexts;
    delete marked['missa/Sancti/10-08 [Nova] (feria 7)'];
    marked['missa/Sancti/10-09 [Nova]'] = 'day-dependent';
    marked['missa/Sancti/10-07 [Deest]'] = 'day-dependent';
    const mismatches = compareExpectedCounts(expected, measured);
    expect(mismatches.map(describeExpectedCountMismatch)).toEqual([
      'propers-and-commons uncomparedMissingMarkerTexts « missa/Sancti/10-07 [Deest] » : attendu day-dependent, mesuré reported-missing-by-reference',
      'propers-and-commons uncomparedMissingMarkerTexts « missa/Sancti/10-08 [Nova] (feria 7) » : attendu absent, mesuré absent-from-reference',
      'propers-and-commons uncomparedMissingMarkerTexts « missa/Sancti/10-09 [Nova] » : attendu day-dependent, mesuré absent',
    ]);
  });
});

describe('parseExpectedCounts', () => {
  test('schéma strict : périmètre ou statut manquant ou inconnu, champ inconnu, nombre invalide', () => {
    const valid = measureExpectedCounts(entries);
    expect(parseExpectedCounts(valid)).toEqual(valid);
    const withoutScope = structuredClone(valid) as { scopes: Record<string, unknown> };
    delete withoutScope.scopes.appendix;
    expect(() => parseExpectedCounts(withoutScope)).toThrow(/invalide/);
    const unknownScope = structuredClone(valid) as { scopes: Record<string, unknown> };
    unknownScope.scopes.liber = valid.scopes.other;
    expect(() => parseExpectedCounts(unknownScope)).toThrow(/invalide/);
    const unknownStatus = structuredClone(valid) as {
      scopes: { other: { statusCounts: Record<string, number> } };
    };
    unknownStatus.scopes.other.statusCounts.alius = 0;
    expect(() => parseExpectedCounts(unknownStatus)).toThrow(/invalide/);
    expect(() => parseExpectedCounts({ ...valid, commit: 'abc' })).toThrow(/invalide/);
    const negative = structuredClone(valid);
    negative.scopes.other.conditionalIdenticalCount = -1;
    expect(() => parseExpectedCounts(negative)).toThrow(/invalide/);
    const fractional = structuredClone(valid);
    fractional.scopes.other.statusCounts.identical = 1.5;
    expect(() => parseExpectedCounts(fractional)).toThrow(/invalide/);
  });

  test('schéma strict des textes marqués : objet clé → statut, ancien nombre refusé', () => {
    const valid = measureExpectedCounts(entries);
    const asArray = structuredClone(valid) as { scopes: { other: Record<string, unknown> } };
    asArray.scopes.other.uncomparedMissingMarkerTexts = ['missa/Sancti/10-07 [Deest]'];
    expect(() => parseExpectedCounts(asArray)).toThrow(/invalide/);
    const unknownStatus = structuredClone(valid) as {
      scopes: { other: { uncomparedMissingMarkerTexts: Record<string, string> } };
    };
    unknownStatus.scopes.other.uncomparedMissingMarkerTexts['missa/Sancti/10-07 [Deest]'] = 'alius';
    expect(() => parseExpectedCounts(unknownStatus)).toThrow(/invalide/);
    const oldCount = structuredClone(valid) as { scopes: { other: Record<string, unknown> } };
    oldCount.scopes.other.uncomparedMissingMarkerTextCount = 0;
    expect(() => parseExpectedCounts(oldCount)).toThrow(/invalide/);
  });

  test('le fichier versionné est valide', () => {
    expect(() => readExpectedCounts(EXPECTED_COUNTS_PATH)).not.toThrow();
  });
});

describe('readExpectedCounts et writeExpectedCounts', () => {
  test('écrit puis relit les mêmes nombres, au format de Prettier', () => {
    const path = join(createTemporaryDirectory(), 'expected-counts.json');
    const counts = measureExpectedCounts(entries);
    writeExpectedCounts(path, counts);
    expect(readExpectedCounts(path)).toEqual(counts);
    const written = readFileSync(path, 'utf8');
    expect(written.endsWith('}\n')).toBe(true);
    expect(written).toContain('\n  "scopes": {\n    "mass-ordinary": {\n      "statusCounts": {\n');
  });

  test('fichier absent : erreur qui donne la commande de mise à jour', () => {
    const path = join(createTemporaryDirectory(), 'expected-counts.json');
    expect(() => readExpectedCounts(path)).toThrow(
      /absent\. Lance « npm run contenu:comparer -- --update-expected-counts »/,
    );
  });
});
