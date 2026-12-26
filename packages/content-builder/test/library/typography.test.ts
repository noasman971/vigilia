// Typographie française : des signes et des espaces changent, jamais une lettre.
import { describe, expect, test } from 'vitest';
import { applyFrenchTypography } from '../../src/library/typography.ts';

/** Espace insécable, écrite « ~ » dans ces attentes. */
const show = (text: string) => applyFrenchTypography(text).replaceAll(String.fromCharCode(0xa0), '~');

describe('applyFrenchTypography', () => {
  test.each([
    ["l'âme", 'l’âme'],
    ['mot "cité" mot', 'mot “cité” mot'],
    ['("cité")', '(“cité”)'],
    ['mot: mot; mot! mot?', 'mot~: mot~; mot~! mot~?'],
    ['mot ! mot ?!', 'mot~! mot~?!'],
    ['« mot » «mot»', '«~mot~» «~mot~»'],
    ['«"cité"»', '«~“cité”~»'],
    ['mot  mot\n mot', 'mot mot mot'],
    // Morceau de phrase : l'espace du bord sépare deux morceaux, elle reste.
    [' réponse, ', ' réponse, '],
  ])('« %s »', (source, expected) => expect(show(source)).toBe(expected));

  test('une seconde fois, plus rien ne change', () => {
    const once = applyFrenchTypography('« L\'ange dit: "mot" »');
    expect(applyFrenchTypography(once)).toBe(once);
  });

  test('aucune lettre ne change', () => {
    const source = 'Ô  Mère, œuvre l\'âme : "DIEU" « é » ; 1 747 ?';
    const keepLetters = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '');
    expect(keepLetters(applyFrenchTypography(source))).toBe(keepLetters(source));
  });
});
