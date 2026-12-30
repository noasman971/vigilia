import { describe, expect, it } from 'vitest';
import { dropPageNumbers, joinParagraphs } from '../../src/books/printed-page.ts';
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
