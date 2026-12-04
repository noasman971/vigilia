// Rapports : summary.json (chiffres), differences.json (écarts), rapport Markdown. Phrases factices.
import { MISSING_REFERENCE_MARKER_PREFIX } from '@vigilia/content-schema';
import { describe, expect, test } from 'vitest';
import { applyClassifications } from '../src/classifications.ts';
import { measureExpectedCounts, type ExpectedCounts } from '../src/expected-counts.ts';
import { compareWithReference } from '../src/fidelity-comparison.ts';
import {
  buildFidelityDifferences,
  buildFidelitySummary,
  formatCount,
  renderFidelityMarkdown,
  type FidelityRunContext,
} from '../src/fidelity-report.ts';
import { computeNormalizedTextSha256 } from '../src/normalization.ts';
import { checkPreamblesAgainstRawFiles } from '../src/raw-preamble-check.ts';
import { NO_EXCLUSIONS, createReference, createText } from './fixtures.ts';

const CONTEXT: FidelityRunContext = {
  comparedAt: '2026-12-03T12:00:00Z',
  durationSeconds: 12.5,
  perlDurationSeconds: 11,
  rubricsVersion: 'Rubrics 1960 - 1960',
  divinumOfficium: { repositoryUrl: 'https://example.invalid/divinum-officium.git', commit: 'c'.repeat(40) },
  database: {
    path: 'content/build/public.sqlite',
    schemaVersion: 1,
    contentFingerprint: `sha256:${'d'.repeat(64)}`,
    fileSha256: `sha256:${'e'.repeat(64)}`,
    divinumOfficiumCommit: 'c'.repeat(40),
  },
  perl: { executable: 'perl', origin: 'path' },
  diagnostics: {
    perlVersion: 'v5.38.2',
    fileCount: 3,
    sectionCount: 4,
    preambleCount: 1,
    warningCount: 0,
    unitSeparatorCount: 0,
    engineErrorLength: 0,
    rawPreambleDifferences: [],
  },
};

const entries = compareWithReference({
  referenceSections: [
    createReference('Sancti/10-07', 'Oratio'),
    createReference('Sancti/10-07', 'Secreta', 'alpha beta gamma'),
    createReference('Psalterium/Psalmi/Psalm1', '__preamble', 'Versus primus.', 'horas'),
    createReference('Martyrologium/10-07', 'Martyrologium', 'Linea prima.', 'horas'),
  ],
  vigiliaTexts: [
    createText({ file: 'Sancti/10-07', section: 'Oratio' }),
    createText({ file: 'Sancti/10-07', section: 'Secreta', content: 'alpha delta gamma' }),
    createText({
      domain: 'horas',
      file: 'Psalterium/Psalmi/Psalm1',
      section: '__preamble',
      content: 'Versus primus.',
    }),
  ],
  exclusions: NO_EXCLUSIONS,
});
const rawResults = checkPreamblesAgainstRawFiles(entries, () => 'Versus alter.');

describe('buildFidelitySummary', () => {
  test('chiffres par périmètre et au total, préambules à part, écart non classé : contrôle en échec', () => {
    const outcome = applyClassifications(entries, []);
    const summary = buildFidelitySummary(
      CONTEXT,
      entries,
      outcome,
      rawResults,
      measureExpectedCounts(entries),
    );
    const propers = summary.scopes.find((scope) => scope.scope === 'propers-and-commons');
    expect(propers?.comparableCount).toBe(2);
    expect(propers?.statusCounts.different).toBe(1);
    expect(propers?.differenceCategoryCounts.unclassified).toBe(1);
    expect(summary.total.keyCount).toBe(4);
    expect(summary.total.statusCounts['missing-from-vigilia']).toBe(1);
    expect(summary.total.withoutPreamble.keyCount).toBe(3);
    expect(summary.total.rawPreambleCheck).toEqual({
      checkedCount: 1,
      identicalCount: 0,
      dayDependentInVigiliaCount: 0,
    });
    expect(summary.rawPreambleDifferences).toEqual([
      { domain: 'horas', file: 'Psalterium/Psalmi/Psalm1', scope: 'psalter', isDayDependentInVigilia: false },
    ]);
    expect(summary.differences.map((difference) => [difference.section, difference.category])).toEqual([
      ['Secreta', 'unclassified'],
      ['Martyrologium', 'unclassified'],
    ]);
    expect(summary.isCheckSuccessful).toBe(false);
  });

  test('chaque écart classé, aucun classement périmé : contrôle réussi', () => {
    const outcome = applyClassifications(entries, [
      {
        domain: 'missa',
        file: 'Sancti/10-07',
        section: 'Secreta',
        status: 'different',
        category: 'divinum-officium-bug',
        explanation: 'Explication factice.',
        vigiliaTextSha256: computeNormalizedTextSha256('alpha delta gamma'),
        referenceTextSha256: computeNormalizedTextSha256('alpha beta gamma'),
      },
      {
        domain: 'horas',
        file: 'Martyrologium/10-07',
        section: 'Martyrologium',
        status: 'missing-from-vigilia',
        category: 'owner-decision',
        explanation: 'Explication factice.',
        vigiliaTextSha256: null,
        referenceTextSha256: computeNormalizedTextSha256('Linea prima.'),
      },
    ]);
    const summary = buildFidelitySummary(
      CONTEXT,
      entries,
      outcome,
      rawResults,
      measureExpectedCounts(entries),
    );
    expect(summary.total.differenceCategoryCounts).toEqual({
      'vigilia-bug': 0,
      'divinum-officium-bug': 1,
      'documented-choice': 0,
      'owner-decision': 1,
      unclassified: 0,
    });
    expect(summary.isCheckSuccessful).toBe(true);
  });
});

describe('buildFidelityDifferences et renderFidelityMarkdown', () => {
  test('écart situé, extraits normalisés, listes de clés', () => {
    const differences = buildFidelityDifferences(entries, applyClassifications(entries, []));
    expect(differences.differences[0]).toMatchObject({
      section: 'Secreta',
      firstDifferenceIndex: 6,
      vigiliaExcerpt: 'alpha delta gamma',
      referenceExcerpt: 'alpha beta gamma',
    });
    expect(differences.differences[1]).toMatchObject({
      section: 'Martyrologium',
      vigiliaText: null,
      firstDifferenceIndex: null,
    });
    expect(differences.missingFromVigilia).toEqual([
      { domain: 'horas', file: 'Martyrologium/10-07', section: 'Martyrologium' },
    ]);
  });

  test('rapport Markdown : date, commit, tableau, mesure du 1er décembre, écarts', () => {
    const outcome = applyClassifications(entries, []);
    const markdown = renderFidelityMarkdown(
      buildFidelitySummary(CONTEXT, entries, outcome, rawResults, measureExpectedCounts(entries)),
      buildFidelityDifferences(entries, outcome),
    );
    expect(markdown).toContain('- Date de mesure : 2026-12-03T12:00:00Z');
    expect(markdown).toContain(`commit \`${'c'.repeat(40)}\``);
    // Colonnes : clés, comparables, identiques, à l'octet, sous condition, différents, dépendant du
    // jour, introuvables pour DO, renvois non résolus, absents de Vigilia, exclus, absents de DO.
    expect(markdown).toContain('| **Total** | 4 | 3 | 2 | 2 | 0 | 1 | 0 | 0 | 0 | 1 | 0 | 0 |');
    expect(markdown).toContain('## Mesure du 1er décembre 2026 refaite');
    expect(markdown).toContain('### missa/Sancti/10-07 [Secreta]');
    expect(markdown).toContain('classement : **non classé**');
    expect(markdown).toContain('- Différent du fichier brut : horas/Psalterium/Psalmi/Psalm1');
  });
});

describe('nombres attendus, identiques sous condition, marques « ⟦manquant » non comparées', () => {
  const marked = `alpha\n${MISSING_REFERENCE_MARKER_PREFIX}Commune/C9:Oratio⟧\n${MISSING_REFERENCE_MARKER_PREFIX}Sancti/12-26:Octava⟧`;
  const markedEntries = compareWithReference({
    referenceSections: [
      createReference('Sancti/10-07', 'Conditio'),
      createReference('Sancti/10-07', 'Deest', 'Commune/C9:Oratio is missing!'),
    ],
    vigiliaTexts: [
      createText({ file: 'Sancti/10-07', section: 'Conditio', variantCondition: 'tempore paschali' }),
      createText({ file: 'Sancti/10-07', section: 'Deest', content: marked }),
      createText({ file: 'Sancti/10-07', section: 'Nova', content: marked, variantCondition: 'feria 7' }),
    ],
    exclusions: NO_EXCLUSIONS,
  });
  const markedOutcome = applyClassifications(markedEntries, []);

  test('summary.json : sous-compte, liste des textes marqués sans leur texte, contrôle réussi', () => {
    const summary = buildFidelitySummary(
      CONTEXT,
      markedEntries,
      markedOutcome,
      [],
      measureExpectedCounts(markedEntries),
    );
    const propers = summary.scopes.find((scope) => scope.scope === 'propers-and-commons');
    expect(propers?.conditionalIdenticalCount).toBe(1);
    expect(propers?.uncomparedMissingMarkerTextCount).toBe(2);
    expect(summary.uncomparedMissingMarkerTexts).toEqual([
      {
        domain: 'missa',
        file: 'Sancti/10-07',
        section: 'Deest',
        scope: 'propers-and-commons',
        status: 'reported-missing-by-reference',
        variantCondition: '',
        missingReferences: ['Commune/C9:Oratio', 'Sancti/12-26:Octava'],
      },
      {
        domain: 'missa',
        file: 'Sancti/10-07',
        section: 'Nova',
        scope: 'propers-and-commons',
        status: 'absent-from-reference',
        variantCondition: 'feria 7',
        missingReferences: ['Commune/C9:Oratio', 'Sancti/12-26:Octava'],
      },
    ]);
    expect(JSON.stringify(summary)).not.toContain('alpha');
    expect(summary.expectedCountMismatches).toEqual([]);
    expect(summary.isCheckSuccessful).toBe(true);
  });

  test('un nombre attendu change, un texte marqué aussi : contrôle en échec, écarts nommés, rapport', () => {
    const expected: ExpectedCounts = structuredClone(measureExpectedCounts(markedEntries));
    delete expected.scopes['propers-and-commons'].uncomparedMissingMarkerTexts['missa/Sancti/10-07 [Deest]'];
    expected.scopes['propers-and-commons'].statusCounts['absent-from-reference'] = 0;
    const summary = buildFidelitySummary(CONTEXT, markedEntries, markedOutcome, [], expected);
    expect(summary.expectedCountMismatches).toEqual([
      {
        scope: 'propers-and-commons',
        name: 'statusCounts.absent-from-reference',
        expected: 0,
        measured: 1,
      },
      {
        scope: 'propers-and-commons',
        name: 'uncomparedMissingMarkerTexts',
        text: 'missa/Sancti/10-07 [Deest]',
        expected: null,
        measured: 'reported-missing-by-reference',
      },
    ]);
    expect(summary.isCheckSuccessful).toBe(false);
    const markdown = renderFidelityMarkdown(summary, buildFidelityDifferences(markedEntries, markedOutcome));
    expect(markdown).toContain('(2 écart(s))');
    expect(markdown).toContain(
      '- propers-and-commons uncomparedMissingMarkerTexts « missa/Sancti/10-07 [Deest] » : attendu absent, mesuré reported-missing-by-reference',
    );
    expect(markdown).toContain('--update-expected-counts');
    expect(markdown).toContain('## Textes non comparés avec la marque « ⟦manquant » (2)');
    expect(markdown).toContain(
      '- missa/Sancti/10-07 [Nova] (condition « feria 7 ») : statut `absent-from-reference`, renvois `Commune/C9:Oratio`, `Sancti/12-26:Octava`',
    );
    expect(markdown).toContain('| **Total** | 3 | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1 |');
  });
});

describe('formatCount', () => {
  test('espace simple entre les milliers', () => {
    expect(formatCount(36661)).toBe('36 661');
    expect(formatCount(12)).toBe('12');
  });
});
