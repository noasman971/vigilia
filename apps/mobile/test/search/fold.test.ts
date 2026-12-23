// Repli des textes : le même en JavaScript et en SQL. Le SQL tourne dans une base vide, sans FTS5.
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, test } from 'vitest';
import { foldSql, foldText, normalizeForMatch } from '../../src/search/fold.ts';

const ACUTE = String.fromCharCode(0x301);
const DIAERESIS = String.fromCharCode(0x308);

const EXAMPLES: readonly (readonly [string, string])[] = [
  ['Cœlum', 'celum'],
  ['cæli', 'celi'],
  ['CAELI', 'celi'],
  ['coeli', 'celi'],
  ['Ǽternus prǽmia', 'eternus premia'],
  [`œ${ACUTE}conomus`, 'economus'],
  ['ÁÀÂÄáàâä', 'aaaaaaaa'],
  ['ÉÈÊËéèêë', 'eeeeeeee'],
  ['ÓÖóö', 'oooo'],
  ['Jejúnium', 'ieiúnium'],
  ['qu&#509;sumus', 'quesumus'],
  ["d'Été ''", "d'ete ''"],
  ['', ''],
];

const database = new DatabaseSync(':memory:');
afterAll(() => database.close());

describe('foldText et foldSql', () => {
  const statement = database.prepare(`SELECT ${foldSql('?')} AS folded`);

  test.each(EXAMPLES)('« %s » donne « %s », en JavaScript et en SQL', (text, folded) => {
    expect(foldText(text)).toBe(folded);
    expect(statement.get(text)?.folded).toBe(folded);
  });
});

describe('normalizeForMatch', () => {
  test('ôte aussi les accents et les majuscules que le repli laisse à SQLite', () => {
    expect(normalizeForMatch('Ígnis ÚNUS dýnamis')).toBe('ignis unus dynamis');
    expect(normalizeForMatch(`u${DIAERESIS}ber`)).toBe('uber');
  });

  test('rend la même chose pour toutes les façons d’écrire un mot', () => {
    expect(new Set(['cælum', 'cœlum', 'Caelum', 'COELUM', 'celum'].map(normalizeForMatch))).toEqual(
      new Set(['celum']),
    );
  });
});
