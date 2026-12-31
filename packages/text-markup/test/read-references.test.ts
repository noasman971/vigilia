// Références à la Bible écrites dans un texte. Les phrases sont inventées ; seules les références ont la forme des livres.
import { describe, expect, test } from 'vitest';
import { readReferences, readRoman } from '../src/index.ts';

/** « mt 5,3-5 », dans l'ordre. */
const read = (text: string): string[] =>
  readReferences(text).read.map(({ book, chapter, verse, lastVerse }) => {
    const verses = verse === null ? '' : `,${verse}${lastVerse === verse ? '' : `-${String(lastVerse)}`}`;
    return `${book} ${chapter}${verses}`;
  });

describe('formes du missel latin', () => {
  test.each([
    ['Rom 13:11-14.', 'rm 13,11-14'],
    ['1 Cor 3:19', '1co 3,19'],
    ['Joann. 1:1-14', 'jn 1,1-14'],
    ['(Isa 49:1; 50:2)', 'is 49,1|is 50,2'],
    ['1 Joann 2, 14-17', '1jn 2,14-17'],
    ['Eccli 15:5', 'si 15,5'],
    ['Num 20:1, 3, 6-13', 'nb 20,1'],
    ['4 Reg 5:1-15', '2r 5,1-15'],
    ['1 Reg 3:1', '1s 3,1'],
  ])('%s', (text, expected) => expect(read(text).join('|')).toBe(expected));
});

describe('formes des vieux livres français', () => {
  test.each([
    ['Un mot. (Matth. V, 3.)', 'mt 5,3'],
    ['Un mot (Matt., XVII, 5) ».', 'mt 17,5'],
    ['Un mot (I Cor., XV, 3 et 4).', '1co 15,3'],
    ['Un mot (IV Rois, XIX, 35).', '2r 19,35'],
    ['Un mot (Ps. 8. 9.).', 'ps 8,9'],
    ['Un mot (Heb. 12. 23.).', 'he 12,23'],
    ['Un mot (Isaï. III, 9, 10. Sept.)', 'is 3,9'],
    ['Un mot (1 Johan. III, 8.)', '1jn 3,8'],
    ['Un mot (Lc 10, 20).', 'lc 10,20'],
    ['Un mot (Cant. 1, 3.)', 'ct 1,3'],
    ['Un mot (Jean, V).', 'jn 5'],
    ['Un mot (Luc. XV, 4 ; XVI, 20).', 'lc 15,4|lc 16,20'],
    ['Un mot (Ephes. III, v. 14.)', 'ep 3,14'],
  ])('%s', (text, expected) => expect(read(text).join('|')).toBe(expected));

  test('la place est celle de la référence, sans la parenthèse', () => {
    const text = 'Un mot. (Matth. V, 3.) Un autre.';
    const [reference] = readReferences(text).read;
    expect(text.slice(reference?.start, reference?.end)).toBe('Matth. V, 3');
  });

  test('le verset d’une référence ne devient pas le numéro du livre suivant', () => {
    expect(read('(Joh. XV, 1, 4. Joh. X, 9.)')).toEqual(['jn 15,1', 'jn 10,9']);
  });
});

describe('ce qui n’est pas sûr reste à part', () => {
  test.each([
    ['(Eccl. III, 5.)', 'eccl'],
    ['(Ibid. XXV, 21.)', 'ibid'],
    ['(Jud. I, 9.)', 'jud'],
    ['(Cor. III, 5.)', 'cor'],
    ['(Rois, XII, 3.)', 'rois'],
  ])('%s : aucun livre deviné', (text, name) => {
    const { read: found, unread } = readReferences(text);
    expect(found).toEqual([]);
    expect(unread.map((reference) => reference.name)).toEqual([name]);
  });

  test.each([
    'Luc XV vint un jour de marché.',
    'Le roi Marc avait 3 fils.',
    'Au chapitre V, 3, il est dit.',
    'Un mot (V, 3).',
    'Voyez la page 12, 4.',
  ])('« %s » : pas une référence', (text) => {
    expect(readReferences(text)).toEqual({ read: [], unread: [] });
  });

  test('nombres romains mal écrits', () => {
    expect(['XIV', 'xl', 'CXVIII', 'IIII', 'VX', ''].map(readRoman)).toEqual([14, 40, 118, null, null, null]);
  });
});
