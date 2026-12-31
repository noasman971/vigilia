import { describe, expect, it } from 'vitest';
import { cutExcerpt, findMatchPlace } from '../../src/books/book-excerpt.ts';

const join = (pieces: readonly { readonly text: string }[]) => pieces.map(({ text }) => text).join('');
const LONG = `${'La mer monte et descend. '.repeat(40)}Le vieux phare veille sur le port. ${'Le vent souffle encore. '.repeat(40)}`;

describe('extrait d’un long alinéa', () => {
  it('un alinéa court se montre entier', () => {
    const text = 'Le bateau est petit.';
    expect(cutExcerpt(text, findMatchPlace(text, ['petit']), ['petit'])).toEqual([
      { text: 'Le bateau est ', isMatch: false },
      { text: 'petit', isMatch: true },
      { text: '.', isMatch: false },
    ]);
  });

  it('un long alinéa se coupe entre deux mots, le mot trouvé dedans ; « … » le dit', () => {
    const shown = cutExcerpt(LONG, findMatchPlace(LONG, ['phare']), ['phare']);
    const text = join(shown);
    expect(text.length).toBeLessThan(200);
    expect(text).toMatch(/^…\S.*\S…$/u);
    expect(LONG).toContain(text.slice(1, -1));
    expect(shown.filter(({ isMatch }) => isMatch)).toEqual([{ text: 'phare', isMatch: true }]);
  });

  it('montre l’endroit où les mots cherchés sont ensemble, non le premier venu', () => {
    const start = findMatchPlace(LONG, ['le', 'port', 'phare']);
    expect(LONG.slice(start, start + 14)).toBe('Le vieux phare');
  });

  it('un mot de la fin, un mot du début, aucun mot', () => {
    const end = `${LONG}Amarre.`;
    expect(join(cutExcerpt(end, findMatchPlace(end, ['amarre']), ['amarre']))).toMatch(/Amarre\.$/);
    expect(join(cutExcerpt(LONG, 0, ['mer']))).toMatch(/^La mer monte/);
    expect(findMatchPlace(LONG, ['baleine'])).toBe(0);
  });

  it('un mot plus long que l’extrait ne se perd pas', () => {
    const word = 'a'.repeat(400);
    expect(join(cutExcerpt(word, 0, ['aaa']))).toBe(word);
  });
});
