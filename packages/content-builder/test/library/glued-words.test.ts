// Mots que les fichiers ont collés : un blanc revient aux seuls endroits des listes, et aucun signe ne change.
import { describe, expect, test } from 'vitest';
import { hasGluedWords, separateGluedWords } from '../../src/library/glued-words.ts';

const removeSpaces = (text: string) => text.replace(/\s/g, '');

describe('Vulgate : étiquettes de l’édition', () => {
  test.each([
    ['PrologusVerset un', 'Prologus\nVerset un'],
    ['AlephVerset un', 'Aleph\nVerset un'],
    ['HethVerset un', 'Heth\nVerset un'],
    // Une étiquette au milieu du verset prend aussi sa ligne.
    ['Verset un. BethVerset deux', 'Verset un.\nBeth\nVerset deux'],
    ['SponsaVerset un. SponsusVerset deux', 'Sponsa\nVerset un.\nSponsus\nVerset deux'],
    // La plus longue d'abord : « Chorus » seul couperait le nom en deux.
    ['Chorus AdolescentularumVerset un', 'Chorus Adolescentularum\nVerset un'],
    ['Chorus FratrumVerset un', 'Chorus Fratrum\nVerset un'],
  ])('« %s »', (source, expected) => {
    expect(separateGluedWords(source, 'v', 'ct 1,1')).toBe(expected);
    expect(removeSpaces(expected)).toBe(removeSpaces(source));
  });

  test.each(['Beth verset', 'Hebron verset', 'Bethania verset', 'Heliu verset', 'verset un'])(
    '« %s » : une étiquette que rien ne touche, ou un autre mot, ne bouge pas',
    (source) => expect(separateGluedWords(source, 'v', 'gn 1,1')).toBe(source),
  );
});

describe('Crampon : coupures perdues', () => {
  test('à l’endroit noté, une seule espace revient', () => {
    expect(separateGluedWords('mot justiceDignes mot', 'c', 'lc 1,75')).toBe('mot justice Dignes mot');
  });

  test('un verset peut en avoir deux', () => {
    expect(separateGluedWords('fugitifset mot captivesà mot', 'c', 'nb 21,29')).toBe(
      'fugitifs et mot captives à mot',
    );
  });

  test('ailleurs, les mêmes lettres ne bougent pas', () => {
    for (const verse of ['lc 1,7', 'lc 11,75', 'mt 1,75']) {
      expect(separateGluedWords('justiceDignes', 'c', verse)).toBe('justiceDignes');
    }
  });

  test('si le fichier est réparé un jour, rien ne s’ajoute', () => {
    expect(separateGluedWords('justice Dignes', 'c', 'lc 1,75')).toBe('justice Dignes');
  });
});

test('Fillion et Tours restent tels quels, fautes comprises', () => {
  for (const bible of ['f', 'r'] as const) {
    expect(separateGluedWords('AlephVerset justiceDignes', bible, 'lc 1,75')).toBe(
      'AlephVerset justiceDignes',
    );
  }
});

test('deux mots encore collés se repèrent, accents compris', () => {
  expect(hasGluedWords('étéÉté')).toBe(true);
  expect(hasGluedWords('Verset un. Été, DIEU')).toBe(false);
});
