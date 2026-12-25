// Typographie des phrases de l'interface : espaces insécables, et « 1er » en exposant.
import { expect, test } from 'vitest';
import { protectFrenchSpacing, raiseOrdinals } from '../../src/ui/french-spacing.ts';

const NO_BREAK_SPACE = String.fromCharCode(0xa0);

test('ni « : » ni guillemet seul en début de ligne', () => {
  expect(protectFrenchSpacing('Revenir à : « Hymne »')).toBe(
    'Revenir à_: «_Hymne_»'.replaceAll('_', () => NO_BREAK_SPACE),
  );
});

test('« 1er » prend un vrai exposant ; rien d’autre ne change', () => {
  expect(raiseOrdinals('Du 1er mars au 1er mai')).toBe('Du 1ᵉʳ mars au 1ᵉʳ mai');
  for (const words of ['21 mars', 'Hiver', 'N1er', '11er']) expect(raiseOrdinals(words)).toBe(words);
});
