// Classement des écarts (ADR 0007, section 6.5) : schéma, écarts non classés, classements périmés.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { applyClassifications, parseClassifications, type Classification } from '../src/classifications.ts';
import { compareWithReference } from '../src/fidelity-comparison.ts';
import { computeNormalizedTextSha256 } from '../src/normalization.ts';
import { CLASSIFICATIONS_PATH } from '../src/paths.ts';
import { NO_EXCLUSIONS, createReference, createText } from './fixtures.ts';

const entries = compareWithReference({
  referenceSections: [
    createReference('Sancti/10-07', 'Diversa', 'alpha'),
    createReference('Sancti/10-07', 'Altera', 'gamma'),
    createReference('Sancti/10-07', 'Absens', 'delta'),
    createReference('Sancti/10-07', 'Identica'),
  ],
  vigiliaTexts: [
    createText({ file: 'Sancti/10-07', section: 'Diversa', content: 'beta' }),
    createText({ file: 'Sancti/10-07', section: 'Altera', content: 'epsilon' }),
    createText({ file: 'Sancti/10-07', section: 'Identica' }),
  ],
  exclusions: NO_EXCLUSIONS,
});

function classify(section: string, overrides: Partial<Classification> = {}): Classification {
  return {
    domain: 'missa',
    file: 'Sancti/10-07',
    section,
    status: 'different',
    category: 'documented-choice',
    explanation: 'Explication factice.',
    vigiliaTextSha256: computeNormalizedTextSha256('beta'),
    referenceTextSha256: computeNormalizedTextSha256('alpha'),
    ...overrides,
  };
}

describe('parseClassifications', () => {
  test('objet strict : champ inconnu, catégorie inconnue, empreinte mal formée refusés', () => {
    expect(() => parseClassifications({ classifications: [], extra: 1 })).toThrow(/invalide/);
    expect(() =>
      parseClassifications({ classifications: [{ ...classify('Diversa'), category: 'autre' }] }),
    ).toThrow(/invalide/);
    expect(() =>
      parseClassifications({ classifications: [{ ...classify('Diversa'), vigiliaTextSha256: 'ABC' }] }),
    ).toThrow(/SHA-256/);
    expect(() =>
      parseClassifications({ classifications: [{ ...classify('Diversa'), status: 'identical' }] }),
    ).toThrow(/invalide/);
  });

  test('un même écart classé deux fois : refusé', () => {
    expect(() =>
      parseClassifications({ classifications: [classify('Diversa'), classify('Diversa')] }),
    ).toThrow(/deux fois/);
  });

  test('empreinte nulle admise pour un texte absent', () => {
    const classification = classify('Absens', { status: 'missing-from-vigilia', vigiliaTextSha256: null });
    expect(parseClassifications({ classifications: [classification] })).toEqual([classification]);
  });

  test('le fichier versionné est valide et ne classe que des écarts', () => {
    const classifications = parseClassifications(JSON.parse(readFileSync(CLASSIFICATIONS_PATH, 'utf8')));
    for (const classification of classifications) {
      expect(['different', 'missing-from-vigilia']).toContain(classification.status);
      expect(classification.explanation.length).toBeGreaterThan(0);
    }
  });
});

describe('applyClassifications', () => {
  test('écart classé, écart non classé, texte absent', () => {
    const outcome = applyClassifications(entries, [
      classify('Diversa'),
      classify('Absens', {
        status: 'missing-from-vigilia',
        category: 'owner-decision',
        vigiliaTextSha256: null,
        referenceTextSha256: computeNormalizedTextSha256('delta'),
      }),
    ]);
    expect(outcome.staleClassifications).toEqual([]);
    expect(outcome.differences.map((difference) => [difference.entry.section, difference.category])).toEqual([
      ['Absens', 'owner-decision'],
      ['Altera', 'unclassified'],
      ['Diversa', 'documented-choice'],
    ]);
  });

  test('classement périmé : texte changé d’un côté ou de l’autre, statut changé ; l’écart redevient non classé', () => {
    const outcome = applyClassifications(entries, [
      classify('Diversa', { vigiliaTextSha256: computeNormalizedTextSha256('autre') }),
      classify('Altera', {
        vigiliaTextSha256: computeNormalizedTextSha256('epsilon'),
        referenceTextSha256: computeNormalizedTextSha256('autre'),
      }),
      classify('Identica'),
      classify('Nulla'),
    ]);
    expect(
      outcome.staleClassifications.map((stale) => [stale.section, stale.currentStatus, stale.reasons]),
    ).toEqual([
      ['Diversa', 'different', ['vigilia-text-changed']],
      ['Altera', 'different', ['reference-text-changed']],
      ['Identica', 'identical', ['status-changed']],
      ['Nulla', null, ['status-changed']],
    ]);
    expect(outcome.differences.every((difference) => difference.category === 'unclassified')).toBe(true);
  });
});
