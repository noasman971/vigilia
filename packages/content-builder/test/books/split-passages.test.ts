import { describe, expect, it } from 'vitest';
import { splitPassages, type PassagesPlan } from '../../src/books/split-passages.ts';
import { heading, paragraph } from './fake-book.ts';

const PLAN: PassagesPlan = {
  parts: [
    { name: 'Livre premier', count: 2 },
    { name: 'Livre deuxième', count: 1 },
  ],
  cutWords: [],
};
const BLOCKS = [
  heading('1.'),
  { ...paragraph('La mer est grande, et le ciel n’a pas un seul nuage de l’aube au soir.') },
  paragraph('Elle est calme.'),
  heading('2.'),
  { ...paragraph('Le bateau avance.'), misprints: [{ printed: 'batau', shown: 'bateau' }] },
  heading('1.'),
  paragraph('Le vent souffle.'),
];
const split = (blocks = BLOCKS) => splitPassages(blocks, PLAN);

describe('livre fait de courts passages', () => {
  it('un chapitre par passage, avec ses premiers mots à la place d’un titre', () => {
    expect(split().parts).toEqual([
      {
        ...{ name: 'Livre premier', title: '' },
        chapters: [
          { id: '1.1', number: '1', title: '', start: 'La mer est grande, et le ciel n’a pas un seul' },
          { id: '1.2', number: '2', title: '', start: 'Le bateau avance' },
        ],
      },
      {
        ...{ name: 'Livre deuxième', title: '' },
        chapters: [{ id: '2.1', number: '1', title: '', start: 'Le vent souffle' }],
      },
    ]);
  });

  it('garde chaque mot', () => {
    const { chapters, misprints } = split();
    expect(chapters).toEqual({
      '1.1': ['La mer est grande, et le ciel n’a pas un seul nuage de l’aube au soir.', 'Elle est calme.'],
      '1.2': ['Le bateau avance.'],
      '2.1': ['Le vent souffle.'],
    });
    expect(misprints).toEqual([{ printed: 'batau', shown: 'bateau' }]);
  });

  it('refuse un passage sauté, vide, en trop ou en moins', () => {
    expect(() => split(BLOCKS.toSpliced(3, 2))).toThrow('Livre premier : « 1. » à la place de « 2. ».');
    expect(() => split(BLOCKS.toSpliced(4, 1))).toThrow('Livre premier, 2 : aucun texte.');
    expect(() => split(BLOCKS.slice(0, 5))).toThrow('2 passages, 3 attendus.');
    expect(() => split([...BLOCKS, heading('2.'), paragraph('Fin.')])).toThrow('4 passages, 3 attendus.');
  });
});
