// Contrôle de langue : listes, seuils, faux positifs latins connus. Phrases factices.
import { describe, expect, test } from 'vitest';
import {
  ENGLISH_MARKER_WORDS,
  FRENCH_MARKER_WORDS,
  LANGUAGE_CHECK_ABSOLUTE_MARKER_COUNT,
  LANGUAGE_CHECK_MIN_MARKER_COUNT,
  LANGUAGE_CHECK_MIN_MARKER_RATIO,
  checkTextLanguage,
} from '../src/language-check.ts';

/** Un texte de `markerCount` repères anglais (« the ») sur `wordCount` mots. */
function buildText(markerCount: number, wordCount: number): string {
  return [
    ...Array<string>(markerCount).fill('the'),
    ...Array<string>(wordCount - markerCount).fill('verbum'),
  ].join(' ');
}

describe('listes et seuils', () => {
  test('64 repères anglais, 56 français, sans doublon ni mot latin écarté', () => {
    expect(ENGLISH_MARKER_WORDS).toHaveLength(64);
    expect(new Set(ENGLISH_MARKER_WORDS).size).toBe(64);
    expect(FRENCH_MARKER_WORDS).toHaveLength(56);
    expect(new Set(FRENCH_MARKER_WORDS).size).toBe(56);
    for (const latinForm of ['a', 'in', 'is', 'it', 'me', 'o', 'sit', 'he']) {
      expect(ENGLISH_MARKER_WORDS).not.toContain(latinForm);
    }
    for (const latinForm of ['de', 'des', 'est', 'et', 'non', 'qui', 'si', 'te', 'tu', 'une']) {
      expect(FRENCH_MARKER_WORDS).not.toContain(latinForm);
    }
    expect([
      LANGUAGE_CHECK_MIN_MARKER_COUNT,
      LANGUAGE_CHECK_MIN_MARKER_RATIO,
      LANGUAGE_CHECK_ABSOLUTE_MARKER_COUNT,
    ]).toEqual([2, 0.1, 10]);
  });

  test('1 repère : non déclenché', () => {
    expect(checkTextLanguage(buildText(1, 3)).suspectedLanguage).toBeNull();
  });

  test('2 repères sur 20 mots : déclenché ; sur 21 mots : non', () => {
    expect(checkTextLanguage(buildText(2, 20))).toEqual({
      wordCount: 20,
      englishMarkerCount: 2,
      frenchMarkerCount: 0,
      suspectedLanguage: 'en',
    });
    expect(checkTextLanguage(buildText(2, 21)).suspectedLanguage).toBeNull();
  });

  test('10 repères sur 1 000 mots : déclenché', () => {
    expect(checkTextLanguage(buildText(10, 1000)).suspectedLanguage).toBe('en');
    expect(checkTextLanguage(buildText(9, 1000)).suspectedLanguage).toBeNull();
  });

  test('un mot répété compte autant de fois qu’il apparaît', () => {
    expect(checkTextLanguage('the the the').englishMarkerCount).toBe(3);
  });
});

describe('checkTextLanguage', () => {
  test('anglais déclenché', () => {
    const result = checkTextLanguage(
      'This sentence was written in English for the tests, and it should be found.',
    );
    expect(result.suspectedLanguage).toBe('en');
  });

  test('français déclenché, accents retirés avant la comparaison', () => {
    const result = checkTextLanguage(
      'Cette phrase est écrite en français pour les tests : elle doit être trouvée.',
    );
    expect(result.suspectedLanguage).toBe('fr');
    expect(result.frenchMarkerCount).toBeGreaterThanOrEqual(4);
  });

  test('les deux listes déclenchées : la plus forte, l’anglais à égalité', () => {
    expect(checkTextLanguage('the and le la').suspectedLanguage).toBe('en');
    expect(checkTextLanguage('the and le la les').suspectedLanguage).toBe('fr');
  });

  test.each([
    ['« Une » vocatif', 'Deus une et trine'],
    ['« Be + nedico » coupé', 'Be nedico te'],
    ['lettre hébraïque He', 'He. Verbum primum. He. Verbum secundum.'],
    ['« de la Salle »', 'Sancti Ioannis de la Salle confessoris'],
    ['« ad Sur »', 'Et venerunt in desertum ad Sur'],
  ])('latin non déclenché : %s', (_case, text) => {
    expect(checkTextLanguage(text).suspectedLanguage).toBeNull();
  });
});
