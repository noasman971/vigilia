import { describe, expect, it } from 'vitest';
import { writeTitle } from '../../src/books/capital-titles.ts';

const WORDS = { names: ['Dieu', 'Rome', 'Écriture'], fixes: [['a rome', 'à Rome']] } as const;

describe('writeTitle', () => {
  it('écrit un titre en capitales comme une phrase, avec ses noms propres', () => {
    expect(writeTitle('L’ÉCRITURE PARLE DE DIEU, ET DES DIEUX.', WORDS)).toBe(
      'L’Écriture parle de Dieu, et des dieux.',
    );
  });

  it('met une majuscule après un guillemet qui ouvre le titre', () => {
    expect(writeTitle('« DIEU VIT CELA ».', WORDS)).toBe('« Dieu vit cela ».');
    expect(writeTitle('« IL VIT CELA ».', WORDS)).toBe('« Il vit cela ».');
  });

  it('rend l’accent que les capitales n’ont pas, là où la recette le dit', () => {
    expect(writeTitle('QUI VA A ROME.', { ...WORDS, fixes: [['va a Rome', 'va à Rome']] })).toBe(
      'Qui va à Rome.',
    );
  });

  it('garde l’italique du titre', () => {
    expect(writeTitle('DU ⟦FATUM⟧ DE ROME.', WORDS)).toBe('Du ⟦fatum⟧ de Rome.');
  });

  it('ouvre chaque phrase d’un titre par une capitale, quand le livre y met plusieurs phrases', () => {
    const words = { names: [], fixes: [], hasSentences: true };
    expect(writeTitle('LE VENT. — LA MER ? ELLE EST CALME ; LE PORT.', words)).toBe(
      'Le vent. — La mer ? Elle est calme ; le port.',
    );
  });
});
