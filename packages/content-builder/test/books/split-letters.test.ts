import { describe, expect, it } from 'vitest';
import { splitLetters, type LettersPlan } from '../../src/books/split-letters.ts';
import { heading, paragraph } from './fake-book.ts';

const PLAN: LettersPlan = {
  name: 'Lettres',
  letters: [
    { title: 'Lettre à l’île', introduction: 2 },
    { title: 'Lettre au port', introduction: 1 },
  ],
  start: /^⟦Le marin /u,
  cutWords: ['souffle'],
};
const BLOCKS = [
  heading('LETTRE A L’ÎLE.'),
  paragraph('Le traducteur dit où est l’île.'),
  paragraph('Il la trouve belle.'),
  paragraph('⟦Le marin à l’île, salut.⟧'),
  { ...paragraph('Le vent souf¬fle.'), misprints: [{ printed: 'vant', shown: 'vent' }] },
  heading('LETTRE AU PORT.'),
  { ...paragraph('Le traducteur dit où est le port.'), misprints: [{ printed: 'pore', shown: 'port' }] },
  paragraph('⟦Le marin au port, salut.⟧'),
];
const split = (blocks = BLOCKS, plan = PLAN) => splitLetters(blocks, plan);

describe('recueil de lettres', () => {
  it('fait un chapitre par lettre, dans l’ordre du plan', () => {
    expect(split().parts).toEqual([
      {
        ...{ name: 'Lettres', title: '', unit: 'letter' },
        chapters: [
          { id: '1.1', number: null, title: 'Lettre à l’île' },
          { id: '1.2', number: null, title: 'Lettre au port' },
        ],
      },
    ]);
  });

  it('laisse l’introduction du traducteur, et garde chaque mot de la lettre', () => {
    const { chapters, misprints } = split();
    expect(chapters).toEqual({
      '1.1': ['⟦Le marin à l’île, salut.⟧', 'Le vent souffle.'],
      '1.2': ['⟦Le marin au port, salut.⟧'],
    });
    expect(misprints).toEqual([{ printed: 'vant', shown: 'vent' }]);
  });

  it('refuse une introduction plus longue ou plus courte que prévu : une lettre y perdrait ses mots', () => {
    const without = BLOCKS.filter(({ text }) => text !== 'Il la trouve belle.');
    expect(() => split(without)).toThrow('Lettre à l’île : la lettre commence à l’alinéa 2, 3 attendu.');
    expect(() => split(BLOCKS, { ...PLAN, start: /^⟦La marine /u })).toThrow('Lettre à l’île : aucun début.');
  });

  it('refuse une lettre absente, en trop ou déplacée', () => {
    expect(() => split(BLOCKS.slice(0, 5))).toThrow('1 lettre, 2 attendues.');
    expect(() => split([...BLOCKS, ...BLOCKS.slice(0, 5)])).toThrow('3 lettres, 2 attendues.');
    expect(() => split([...BLOCKS.slice(5), ...BLOCKS.slice(0, 5)])).toThrow(
      '« LETTRE AU PORT. » à la place de « Lettre à l’île ».',
    );
  });
});
