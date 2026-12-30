import { describe, expect, it } from 'vitest';
import { dropPageNumbers, dropPageRuns, joinParagraphs } from '../../src/books/printed-page.ts';
import { paragraph } from './fake-book.ts';

describe('restes de la page imprimée', () => {
  it('ôte le numéro de la page que la copie laisse au milieu d’une phrase, et rien d’autre entre parenthèses', () => {
    const blocks = [paragraph('Il est (247) dit (Jean, XIII, 35) deux (2) fois(248).')];
    expect(dropPageNumbers(blocks)).toEqual([paragraph('Il est dit (Jean, XIII, 35) deux (2) fois.')]);
  });

  it('recoud les alinéas que le livre ne coupe pas, sans redire le guillemet de chaque ligne, et refuse un début absent', () => {
    const blocks = [paragraph('« Venez,'), paragraph('« bâtissons »'), paragraph('Fin.')];
    expect(joinParagraphs(blocks, ['bâtissons'])).toEqual([
      paragraph('« Venez, bâtissons »'),
      paragraph('Fin.'),
    ]);
    expect(() => joinParagraphs(blocks, ['Absent'])).toThrow(/Absent/u);
    expect(() => joinParagraphs(blocks, ['Venez'])).toThrow(/Venez/u);
  });

  it('garde le guillemet qui ouvre une citation, quand le début le dit', () => {
    const blocks = [paragraph('Ils se dirent :'), paragraph('« Venez, bâtissons »')];
    expect(joinParagraphs(blocks, ['« Venez'])).toEqual([paragraph('Ils se dirent : « Venez, bâtissons »')]);
  });
});

describe('numéros de page mêlés aux numéros de verset', () => {
  const blocks = [paragraph('Il vint (7) en Judée (3). Il (8) parla.'), paragraph('Et (10) il partit. (11)')];

  it('ôte les numéros qui se suivent, et garde ceux des versets', () => {
    expect(dropPageRuns(blocks, [{ first: 7, last: 11, missing: [9] }])).toEqual([
      paragraph('Il vint en Judée (3). Il parla.'),
      paragraph('Et il partit.'),
    ]);
  });

  it('un second tome reprend ses pages au début', () => {
    const both = [...blocks, paragraph('Le (3) roi (4) dort.')];
    const runs = [
      { first: 7, last: 11, missing: [9] },
      { first: 4, last: 4, missing: [] },
    ];
    expect(dropPageRuns(both, runs).at(-1)).toEqual(paragraph('Le (3) roi dort.'));
  });

  it('refuse un numéro attendu que le texte n’a pas', () => {
    expect(() => dropPageRuns(blocks, [{ first: 7, last: 11, missing: [] }])).toThrow(
      'Page 9 : son numéro manque.',
    );
  });
});
