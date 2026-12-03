// Tests repris de socle-liturgique/test/socle.test.ts : ils n'ont besoin d'aucune base.
import { describe, expect, test } from 'vitest';
import { traiterLignes, vero } from '../src/index.ts';

describe('vero', () => {
  test('1960 oui, autres rites non, jour inconnu', () => {
    expect(vero('rubrica 196')).toBe(true);
    expect(vero('rubrica 1570 aut rubrica 1960')).toBe(true);
    expect(vero('rubrica cisterciensis')).toBe(false);
    expect(vero('nisi rubrica 196')).toBe(false);
    expect(vero('communi Summorum Pontificum')).toBe(true);
    expect(vero('tempore paschali')).toBe(null);
    expect(vero('tempore paschali', { sujets: { tempore: 'Octava Paschæ' } })).toBe(true);
  });
});

describe('traiterLignes', () => {
  test('« sed rubrica » remplace la ligne précédente', () => {
    expect(traiterLignes(['ancien', '(sed rubrica 196)', 'nouveau']).lignes).toEqual(['nouveau']);
    expect(traiterLignes(['ancien', '(sed rubrica cisterciensis)', 'autre', 'fin']).lignes).toEqual([
      'ancien',
      'fin',
    ]);
  });
});
