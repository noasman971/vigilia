// Statut de chaque clé et périmètres (ADR 0007, section 6.4), sur des entrées synthétiques.
import { MISSING_REFERENCE_MARKER_PREFIX } from '@vigilia/content-schema';
import { describe, expect, test } from 'vitest';
import {
  compareWithReference,
  countFidelityEntries,
  isComparedStatus,
  isConditionalIdentical,
  isReportedMissingText,
  isUnresolvedReferenceText,
  listUncomparedMissingMarkerVariants,
  selectFidelityScope,
  type FidelityEntry,
} from '../src/fidelity-comparison.ts';
import { checkPreamblesAgainstRawFiles, readLikeDoRead } from '../src/raw-preamble-check.ts';
import { NO_EXCLUSIONS, createReference, createText } from './fixtures.ts';

function statusOf(entries: FidelityEntry[], file: string, section: string): string | undefined {
  return entries.find((entry) => entry.file === file && entry.section === section)?.status;
}

describe('compareWithReference', () => {
  test('un statut par clé, dans l’ordre de l’ADR', () => {
    const entries = compareWithReference({
      referenceSections: [
        createReference('Sancti/10-07', 'Identica', 'alpha  beta\n\ngamma'),
        createReference('Sancti/10-07', 'Exacta'),
        createReference('Sancti/10-07', 'Diversa', 'alpha'),
        createReference('Sancti/10-07', 'Irresoluta', 'alpha\n@Commune/C1:Oratio'),
        createReference('Sancti/10-07', 'Deest', 'Commune/C9:Oratio is missing!'),
        createReference('Sancti/10-07', 'Exclusa'),
        createReference('Sancti/10-07', 'Absens'),
        createReference('Sancti/10-07', 'Variantes'),
        createReference('Sancti/10-07', 'Dies'),
      ],
      vigiliaTexts: [
        createText({ file: 'Sancti/10-07', section: 'Identica', content: 'alpha beta\ngamma' }),
        createText({ file: 'Sancti/10-07', section: 'Exacta' }),
        createText({ file: 'Sancti/10-07', section: 'Diversa', content: 'beta' }),
        createText({ file: 'Sancti/10-07', section: 'Irresoluta', content: 'alpha' }),
        createText({ file: 'Sancti/10-07', section: 'Variantes', variantCondition: 'tempore paschali' }),
        createText({ file: 'Sancti/10-07', section: 'Variantes', position: 1 }),
        createText({ file: 'Sancti/10-07', section: 'Dies', isDayDependent: true }),
        createText({ file: 'Sancti/10-07', section: 'Nova' }),
        createText({ file: 'Sancti/10-07', section: 'Gallice', language: 'fr' }),
      ],
      exclusions: {
        ...NO_EXCLUSIONS,
        sectionNames: [{ reason: 'Raison factice.', names: ['Exclusa'] }],
      },
    });
    const statuses = Object.fromEntries(entries.map((entry) => [entry.section, entry.status]));
    expect(statuses).toEqual({
      Absens: 'missing-from-vigilia',
      Deest: 'reported-missing-by-reference',
      Dies: 'day-dependent',
      Diversa: 'different',
      Exacta: 'identical',
      Exclusa: 'excluded',
      Identica: 'identical',
      Irresoluta: 'unresolved-by-reference',
      Nova: 'absent-from-reference',
      Variantes: 'day-dependent',
    });
    expect(entries.find((entry) => entry.section === 'Exacta')?.isIdenticalExactly).toBe(true);
    expect(entries.find((entry) => entry.section === 'Identica')?.isIdenticalExactly).toBe(false);
    expect(entries.find((entry) => entry.section === 'Exclusa')?.exclusion).toEqual({
      kind: 'sectionName',
      reason: 'Raison factice.',
      element: 'Exclusa',
    });
    // Les lignes françaises ne sont pas lues : « Gallice » n'a pas de clé.
    expect(statusOf(entries, 'Sancti/10-07', 'Gallice')).toBeUndefined();
  });

  test('clés triées par domaine (messe, puis office), fichier, section ; __preamble repéré', () => {
    const entries = compareWithReference({
      referenceSections: [
        createReference('Psalterium/Psalmi/Psalm1', '__preamble', 'alpha', 'horas'),
        createReference('Sancti/10-08', 'Oratio'),
        createReference('Sancti/10-07', 'Oratio'),
      ],
      vigiliaTexts: [
        createText({
          domain: 'horas',
          file: 'Psalterium/Psalmi/Psalm1',
          section: '__preamble',
          content: 'alpha',
        }),
      ],
      exclusions: NO_EXCLUSIONS,
    });
    expect(entries.map((entry) => `${entry.domain}/${entry.file}`)).toEqual([
      'missa/Sancti/10-07',
      'missa/Sancti/10-08',
      'horas/Psalterium/Psalmi/Psalm1',
    ]);
    expect(entries.map((entry) => entry.isPreamble)).toEqual([false, false, true]);
    expect(entries[2]?.scope).toBe('psalter');
  });
});

describe('compareWithReference, dossiers hors langue', () => {
  const template = '#Pars exempli\n(sed rubrica 196 omittitur)\n$linea';
  const createTemplate = (file: string, content: string) =>
    createText({ domain: 'horas', file, section: '__preamble', content, isDayDependent: true });

  test('fichier brut des deux côtés : comparé, bien qu’il dépende du jour', () => {
    const entries = compareWithReference({
      referenceSections: [
        createReference('Ordinarium/Laudes', '__preamble', template, 'horas'),
        createReference('Ordinarium/Prima', '__preamble', template, 'horas'),
        createReference('Ordinarium/Vespera', '__preamble', template, 'horas'),
        createReference('Psalterium/Psalmi/Psalm1', '__preamble', template, 'horas'),
      ],
      vigiliaTexts: [
        createTemplate('Ordinarium/Laudes', template),
        // Conditions déjà tranchées : l'écart se voit.
        createTemplate('Ordinarium/Prima', '$linea'),
        createTemplate('Psalterium/Psalmi/Psalm1', template),
      ],
      exclusions: NO_EXCLUSIONS,
      languageIndependentFolders: [{ domain: 'horas', folder: 'Ordinarium' }],
    });
    expect(entries.map((entry) => [entry.file, entry.scope, entry.status, entry.isIdenticalExactly])).toEqual(
      [
        ['Ordinarium/Laudes', 'hour-templates', 'identical', true],
        ['Ordinarium/Prima', 'hour-templates', 'different', false],
        ['Ordinarium/Vespera', 'hour-templates', 'missing-from-vigilia', false],
        ['Psalterium/Psalmi/Psalm1', 'psalter', 'day-dependent', false],
      ],
    );
  });

  test('sans dossier hors langue déclaré : un texte qui dépend du jour n’est pas comparé', () => {
    const entries = compareWithReference({
      referenceSections: [createReference('Ordinarium/Laudes', '__preamble', template, 'horas')],
      vigiliaTexts: [createTemplate('Ordinarium/Laudes', template)],
      exclusions: NO_EXCLUSIONS,
    });
    expect(statusOf(entries, 'Ordinarium/Laudes', '__preamble')).toBe('day-dependent');
  });
});

describe('isUnresolvedReferenceText et isReportedMissingText', () => {
  test('renvoi laissé tel quel : une ligne qui commence par « @ »', () => {
    expect(isUnresolvedReferenceText('@Commune/C1')).toBe(true);
    expect(isUnresolvedReferenceText('alpha\n@:Oratio')).toBe(true);
    expect(isUnresolvedReferenceText('Commune/C9:Oratio is missing!')).toBe(false);
    expect(isUnresolvedReferenceText('alpha @ beta')).toBe(false);
  });

  test('section introuvable : « is missing! », statut à part', () => {
    expect(isReportedMissingText('Commune/C9:Oratio is missing!')).toBe(true);
    expect(isReportedMissingText('@Commune/C1')).toBe(false);
  });
});

describe('selectFidelityScope', () => {
  test('premier préfixe qui convient', () => {
    expect(selectFidelityScope('missa', 'Ordo/Ordo')).toBe('mass-ordinary');
    expect(selectFidelityScope('horas', 'Psalterium/Common/Prayers')).toBe('office-ordinary');
    expect(selectFidelityScope('horas', 'Psalterium/Special/Major Special')).toBe('psalter');
    expect(selectFidelityScope('horas', 'Martyrologium/10-07')).toBe('martyrology');
    expect(selectFidelityScope('missa', 'Commune/C1')).toBe('propers-and-commons');
    expect(selectFidelityScope('horas', 'Tempora/Adv1-0')).toBe('propers-and-commons');
    expect(selectFidelityScope('horas', 'Appendix/Index')).toBe('appendix');
    expect(selectFidelityScope('horas', 'Ordinarium/Laudes')).toBe('hour-templates');
    expect(selectFidelityScope('missa', 'Ordinarium/Laudes')).toBe('other');
  });
});

describe('countFidelityEntries', () => {
  test('comparables = identiques + différents', () => {
    const entries = compareWithReference({
      referenceSections: [createReference('Sancti/10-07', 'A'), createReference('Sancti/10-07', 'B', 'beta')],
      vigiliaTexts: [
        createText({ file: 'Sancti/10-07', section: 'A' }),
        createText({ file: 'Sancti/10-07', section: 'B' }),
      ],
      exclusions: NO_EXCLUSIONS,
    });
    const counts = countFidelityEntries(entries);
    expect(counts.keyCount).toBe(2);
    expect(counts.comparableCount).toBe(2);
    expect(counts.identicalExactlyCount).toBe(1);
    expect(counts.statusCounts.different).toBe(1);
    expect(counts.statusCounts.excluded).toBe(0);
    expect(counts.conditionalIdenticalCount).toBe(0);
    expect(counts.uncomparedMissingMarkerTextCount).toBe(0);
  });

  test('identiques sous condition : comptés à part, statut inchangé', () => {
    const entries = compareWithReference({
      referenceSections: [
        createReference('Sancti/10-07', 'Conditio'),
        createReference('Sancti/10-07', 'Libera'),
        createReference('Sancti/10-07', 'Diversa', 'beta'),
      ],
      vigiliaTexts: [
        createText({ file: 'Sancti/10-07', section: 'Conditio', variantCondition: 'tempore paschali' }),
        createText({ file: 'Sancti/10-07', section: 'Libera' }),
        createText({ file: 'Sancti/10-07', section: 'Diversa', variantCondition: 'tempore paschali' }),
      ],
      exclusions: NO_EXCLUSIONS,
    });
    expect(entries.map((entry) => [entry.section, entry.status, isConditionalIdentical(entry)])).toEqual([
      ['Conditio', 'identical', true],
      ['Diversa', 'different', false],
      ['Libera', 'identical', false],
    ]);
    expect(countFidelityEntries(entries).conditionalIdenticalCount).toBe(1);
  });

  test('marque « ⟦manquant » : comptée par texte, seulement dans une clé non comparée', () => {
    const marked = `alpha ${MISSING_REFERENCE_MARKER_PREFIX}Commune/C9:Oratio⟧`;
    const entries = compareWithReference({
      referenceSections: [
        createReference('Sancti/10-07', 'Deest', 'Commune/C9:Oratio is missing!'),
        createReference('Sancti/10-07', 'Variantes'),
        createReference('Sancti/10-07', 'Diversa', 'beta'),
      ],
      vigiliaTexts: [
        createText({ file: 'Sancti/10-07', section: 'Deest', content: marked }),
        createText({
          file: 'Sancti/10-07',
          section: 'Variantes',
          content: marked,
          variantCondition: 'feria 2',
        }),
        createText({ file: 'Sancti/10-07', section: 'Variantes', content: marked, position: 1 }),
        createText({ file: 'Sancti/10-07', section: 'Nova', content: marked }),
        createText({ file: 'Sancti/10-07', section: 'Diversa', content: marked }),
      ],
      exclusions: NO_EXCLUSIONS,
    });
    const counts = Object.fromEntries(
      entries.map((entry) => [
        `${entry.section} ${entry.status}`,
        listUncomparedMissingMarkerVariants(entry).length,
      ]),
    );
    expect(counts).toEqual({
      'Deest reported-missing-by-reference': 1,
      'Diversa different': 0,
      'Nova absent-from-reference': 1,
      'Variantes day-dependent': 2,
    });
    expect(countFidelityEntries(entries).uncomparedMissingMarkerTextCount).toBe(4);
    expect(isComparedStatus('different')).toBe(true);
    expect(isComparedStatus('day-dependent')).toBe(false);
  });
});

describe('contrôle des préambules face au fichier brut', () => {
  test('readLikeDoRead : marque d’ordre des octets ôtée, « \\r\\n » devient « \\n »', () => {
    expect(readLikeDoRead(`${String.fromCharCode(0xfeff)}alpha\r\nbeta\r\n`)).toBe('alpha\nbeta\n');
  });

  test('une variante de préambule seulement ; fichier absent : non identique', () => {
    const entries = compareWithReference({
      referenceSections: [],
      vigiliaTexts: [
        createText({
          domain: 'horas',
          file: 'Psalterium/Psalmi/Psalm1',
          section: '__preamble',
          content: 'alpha\nbeta',
        }),
        createText({
          domain: 'horas',
          file: 'Psalterium/Psalmi/Psalm2',
          section: '__preamble',
          content: 'gamma',
          isDayDependent: true,
        }),
        createText({ domain: 'horas', file: 'Psalterium/Psalmi/Psalm3', section: '__preamble' }),
        createText({ file: 'Sancti/10-07', section: 'Oratio' }),
      ],
      exclusions: NO_EXCLUSIONS,
    });
    const rawFiles: Record<string, string> = {
      'horas/Psalterium/Psalmi/Psalm1': `${String.fromCharCode(0xfeff)}alpha  \r\nbeta\r\n`,
      'horas/Psalterium/Psalmi/Psalm2': 'gamma (sed rubrica 1960) delta',
    };
    const results = checkPreamblesAgainstRawFiles(
      entries,
      (domain, file) => rawFiles[`${domain}/${file}`] ?? null,
    );
    expect(
      results.map((result) => [result.file, result.isIdenticalToRawFile, result.isDayDependentInVigilia]),
    ).toEqual([
      ['Psalterium/Psalmi/Psalm1', true, false],
      ['Psalterium/Psalmi/Psalm2', false, true],
      ['Psalterium/Psalmi/Psalm3', false, false],
    ]);
  });
});
