import { describe, expect, it } from 'vitest';
import { takeHomilyHeads } from '../../src/books/homily-heads.ts';
import { heading, paragraph } from './fake-book.ts';

describe('têtes d’homélies', () => {
  const BLOCKS = [
    ...[heading('HOMÉLIE PREMIÈRE'), paragraph('ANALYSE.'), paragraph('1. Le port. 2. La mer.')],
    ...[heading('1.'), paragraph('La mer est grande.')],
    ...[heading('HOMÉLIE II.'), paragraph('« LE VENT SOUFFLE. » (CHAP. II, 1.)')],
    ...[paragraph('ANA LYSE'), paragraph('1. Le vent.')],
    ...[heading('1.'), paragraph('Il souffle.')],
  ];

  it('sépare le verset du texte, et laisse l’analyse du traducteur', () => {
    expect(takeHomilyHeads(BLOCKS)).toEqual({
      verses: [undefined, '« LE VENT SOUFFLE. » (CHAP. II, 1.)'],
      passages: [
        ...[heading('1.'), paragraph('La mer est grande.')],
        ...[heading('1.'), paragraph('Il souffle.')],
      ],
    });
  });

  it('refuse une tête sans analyse : le texte de l’homélie s’y perdrait', () => {
    expect(() => takeHomilyHeads([heading('HOMÉLIE III'), paragraph('Le roi dort.')])).toThrow(
      'HOMÉLIE III : pas d’analyse.',
    );
  });
});
