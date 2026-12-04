// Normalisation « aux espaces près » (cas de cmp.py) et empreintes. Phrases factices.
import { createHash } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import {
  computeNormalizedTextSha256,
  locateFirstDifference,
  normalizeWhitespace,
} from '../src/normalization.ts';

describe('normalizeWhitespace', () => {
  test('espaces et tabulations réduits à une espace, lignes vides et espaces de bord ôtés', () => {
    expect(normalizeWhitespace('  alpha \t beta  \n\n\n  gamma\t\n')).toBe('alpha beta\ngamma');
  });

  test('saut de ligne Windows et ligne faite d’espaces : un seul saut de ligne', () => {
    expect(normalizeWhitespace('alpha\r\n   \r\nbeta')).toBe('alpha\nbeta');
  });

  test('ni casse, ni accents, ni ponctuation ne changent', () => {
    expect(normalizeWhitespace('Ánima, BETA ; gamma.')).toBe('Ánima, BETA ; gamma.');
  });

  test('« _ » (ligne vide de Divinum Officium) reste un texte', () => {
    expect(normalizeWhitespace('alpha\n_\nbeta')).toBe('alpha\n_\nbeta');
  });
});

describe('computeNormalizedTextSha256', () => {
  test('empreinte du texte normalisé, en hexadécimal minuscule', () => {
    const expected = createHash('sha256').update('alpha beta\ngamma', 'utf8').digest('hex');
    expect(computeNormalizedTextSha256(' alpha  beta \n\n gamma ')).toBe(expected);
    expect(expected).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('locateFirstDifference', () => {
  test('position en caractères Unicode et extraits de 30 avant, 70 après', () => {
    const prefix = 'á'.repeat(40);
    const location = locateFirstDifference(`${prefix}X${'b'.repeat(100)}`, `${prefix}Y`);
    expect(location.firstDifferenceIndex).toBe(40);
    expect(location.vigiliaExcerpt).toBe(`${'á'.repeat(30)}X${'b'.repeat(69)}`);
    expect(location.referenceExcerpt).toBe(`${'á'.repeat(30)}Y`);
  });

  test('un texte qui prolonge l’autre : écart à la fin du plus court', () => {
    expect(locateFirstDifference('alpha', 'alpha beta').firstDifferenceIndex).toBe(5);
  });
});
