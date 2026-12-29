// Le français de la messe a deux sources, jamais ensemble : celui d'un missel (« mass/words »), ou, s'il n'y en a pas, celui de
// vieux livres (« mass/french »). Textes inventés.
import { describe, expect, test, vi } from 'vitest';
import { hasFrenchMass, hasMassNotes, NO_MASS_WORDS, readMassWords } from '../../src/companion/mass-words.ts';
import type { Library } from '../../src/library/library-types.ts';

const takeLibrary = (documents: Readonly<Record<string, unknown>>) => {
  const readDocument = vi.fn((name: string): unknown => documents[name] ?? null);
  return { readDocument } as unknown as Library & { readonly readDocument: typeof readDocument };
};
const printed = {
  'introit|a': { text: 'Texte du vieux livre.', page: 'tome I, vue 3' },
  'collect|b': { text: 'Titre\nAutre texte.', page: 'tome I, vue 4' },
};

describe('le français de la messe', () => {
  test('sans bibliothèque, ou sans ses documents : rien', () => {
    expect(readMassWords(null)).toBe(NO_MASS_WORDS);
    expect(readMassWords(takeLibrary({}))).toEqual(NO_MASS_WORDS);
  });

  test('celui d’un vieux livre se lit d’un trait, un alinéa par ligne, sans sa page ni notes', () => {
    const words = readMassWords(takeLibrary({ 'mass/french': printed }));
    expect(words.french).toEqual({
      'introit|a': [[0, ['Texte du vieux livre.']]],
      'collect|b': [[0, ['Titre', 'Autre texte.']]],
    });
    expect([hasFrenchMass(words), hasMassNotes(words)]).toEqual([true, false]);
  });

  test('quelques mots que le livre n’a pas : son texte vient en morceaux, et eux restent en latin', () => {
    const pieces = [
      [9, 'Début.'],
      [5, null],
      [0, 'Suite\nFin.'],
    ];
    const words = readMassWords(takeLibrary({ 'mass/french': { 'canon|a': { page: 'vue 1', pieces } } }));
    expect(words.french).toEqual({
      'canon|a': [
        [9, ['Début.']],
        [5, null],
        [0, ['Suite', 'Fin.']],
      ],
    });
  });

  test('celui du missel ôte celui des vieux livres : une seule traduction à la fois', () => {
    const own = [[12, ['Texte du missel.']]];
    const words = readMassWords(
      takeLibrary({ 'mass/words': { french: { 'introit|a': own }, aids: {} }, 'mass/french': printed }),
    );
    expect(words.french).toEqual({ 'introit|a': own });
  });

  test('avec des explications : elles gardent leur place', () => {
    const aids = { 'title|x': [[0, [[0, '']]]] };
    const notes = [{ kind: 'n', text: 'Note inventée.' }];
    const library = takeLibrary({
      'mass/words': { french: {}, aids },
      ...{ 'mass/notes': { notes }, 'mass/french': printed },
    });
    expect(readMassWords(library)).toMatchObject({ aids, notes });
    expect(hasFrenchMass(readMassWords(library))).toBe(true);
  });

  test('des places sans notes ne servent à rien : elles s’ôtent', () => {
    const library = takeLibrary({ 'mass/words': { french: {}, aids: { 'title|x': [[0, [[0, '']]]] } } });
    expect(readMassWords(library).aids).toEqual({});
  });

  test('une bibliothèque ne se lit qu’une fois', () => {
    const library = takeLibrary({ 'mass/french': printed });
    expect(readMassWords(library)).toBe(readMassWords(library));
    expect(library.readDocument).toHaveBeenCalledTimes(3);
  });
});
