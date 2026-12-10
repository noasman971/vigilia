// Échappement « ~ » des lignes déjà traitées, sans base : textes de remplissage.
import { describe, expect, test } from 'vitest';
import {
  escapeFixedLine,
  escapeFixedText,
  isAlteredByConditions,
  processConditionalLines,
  type ConditionContext,
} from '../../src/index.ts';

/** Lignes qu'une seconde passe des conditions changerait, et lignes qu'elle laisse. */
const ALTERED_LINES = [
  '(Textus primus, sine conditione:)~',
  '(Textus secundus:)',
  '  (rubrica 1960) Textus tertius.',
  '(sed tempore paschali)',
  '~Textus quartus.',
  '~~Textus quintus.',
  '~(Textus sextus:)~',
];
const UNCHANGED_LINES = [
  'Textus primus.',
  'v. Textus (cum parenthesi) in medio.',
  ' ~Textus post spatium.',
  '(Textus sine fine parenthesis',
  '@Commune/C1:Oratio',
  '@Commune/C1:Oratio:s/(alpha)/beta/',
  '',
  '_',
];
/** Contextes : sans jour, et deux jours connus. */
const CONTEXTS: ConditionContext[] = [
  {},
  { subjects: { tempore: 'Paschæ', feria: '1', die: '' } },
  { subjects: { tempore: 'Passionis', feria: '7', die: 'Sabbato Sancto', missa: '1', ad: 'missam' } },
];

describe('isAlteredByConditions', () => {
  test('vrai pour une ligne qui commence par une condition ou par « ~ »', () => {
    expect(ALTERED_LINES.filter((line) => !isAlteredByConditions(line))).toEqual([]);
  });

  test('faux pour une ligne que les conditions laissent telle quelle', () => {
    expect(UNCHANGED_LINES.filter(isAlteredByConditions)).toEqual([]);
    for (const line of UNCHANGED_LINES) {
      for (const context of CONTEXTS) {
        expect(processConditionalLines([line], context).lines).toEqual([line]);
      }
    }
  });
});

describe('escapeFixedLine', () => {
  test('« ~ » en tête des seules lignes qui en ont besoin', () => {
    expect(escapeFixedLine('(Textus secundus:)')).toBe('~(Textus secundus:)');
    expect(escapeFixedLine('~Textus quartus.')).toBe('~~Textus quartus.');
    expect(escapeFixedLine('Textus primus.')).toBe('Textus primus.');
    expect(escapeFixedLine('@Commune/C1:Oratio')).toBe('@Commune/C1:Oratio');
  });

  test('une ligne échappée traverse les conditions intacte, quel que soit le jour', () => {
    for (const line of [...ALTERED_LINES, ...UNCHANGED_LINES]) {
      for (const context of CONTEXTS) {
        expect(processConditionalLines([escapeFixedLine(line)], context)).toEqual({
          lines: [line],
          isDayDependent: false,
        });
      }
    }
  });
});

describe('escapeFixedText', () => {
  test('texte déjà traité avec un renvoi gardé : rendu tel quel par les conditions', () => {
    // Comme missa/Tempora/Quad6-6 [Prelude] : lignes traitées, puis un renvoi gardé.
    const lines = [
      'v. Textus primus.',
      '_',
      '(Textus secundus:)~',
      'v. Textus tertius.',
      '@:Benedictio Fontis',
    ];
    const escaped = escapeFixedText(lines.join('\n'));
    expect(escaped).toBe(
      'v. Textus primus.\n_\n~(Textus secundus:)~\nv. Textus tertius.\n@:Benedictio Fontis',
    );
    for (const context of CONTEXTS) {
      expect(processConditionalLines(escaped.split('\n'), context).lines).toEqual(lines);
    }
  });

  test('sans les échappements, la seconde passe perdrait la ligne qui suit la parenthèse', () => {
    const lines = ['(Textus secundus:)', 'v. Textus tertius.'];
    expect(processConditionalLines(lines).lines).toEqual([]);
  });
});
