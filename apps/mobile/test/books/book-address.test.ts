import { describe, expect, it } from 'vitest';
import { linkToBookPassage, placePassage, readAskedPassage } from '../../src/books/book-address.ts';

const LINES = ['1. Le bateau est ⟦petit⟧.', { missing: 'Il manque une page.' }, { centered: '⟦Fin⟧' }];

describe('adresse d’un passage', () => {
  it('se lit comme elle s’écrit', () => {
    const { pathname, params } = linkToBookPassage(
      { book: 'bateau', chapter: '1.1', line: 0, start: 3, end: 12 },
      'Bateau',
    );
    expect([pathname, params.livre, params.chapitre]).toEqual(['/livre/[livre]/[chapitre]', 'bateau', '1.1']);
    expect(readAskedPassage(params, LINES)).toEqual({ line: 0, start: 3, end: 12, words: ['bateau'] });
  });

  it.each([
    [{}, 'sans ligne'],
    [{ ligne: '9' }, 'ligne absente'],
    [{ ligne: '1' }, 'phrase de Vigilia'],
    [{ ligne: '-1' }, 'ligne impossible'],
    [{ ligne: '0', debut: '500' }, 'début hors du texte'],
    [{ ligne: ['0', '1'] }, 'ligne répétée'],
  ])('%o : %s', (params, _reason) => {
    expect(readAskedPassage(params, LINES)).toBeNull();
  });

  it('une fin impossible se laisse de côté : le passage s’ouvre quand même', () => {
    expect(readAskedPassage({ ligne: '0', debut: '3', fin: '2' }, LINES)).toEqual({
      ...{ line: 0, start: 3, words: [] },
    });
    expect(readAskedPassage({ ligne: '0', debut: '3', fin: '999' }, LINES)?.end).toBeUndefined();
  });

  it('met la page un peu avant le passage, d’après sa part du texte', () => {
    const lines = ['a'.repeat(1000)];
    expect(placePassage({ line: 0, start: 20 }, lines)).toEqual({ line: 0, part: 0 });
    expect(placePassage({ line: 0, start: 590 }, lines)).toEqual({ line: 0, part: 0.5 });
  });
});
