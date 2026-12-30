import { describe, expect, it } from 'vitest';
import { splitHeaded, type HeadedPlan } from '../../src/books/split-headed.ts';
import { heading, paragraph } from './fake-book.ts';

const PLAN: HeadedPlan = {
  name: 'Vie du gardien',
  opening: 'Préface',
  count: 3,
  misnumbered: { 3: 'IIL' },
  cutWords: [],
};
const BLOCKS = [
  heading('Préface'),
  paragraph('Vous m’avez demandé cette histoire.'),
  heading('Chapitre I'),
  { ...paragraph('Le port est loin.'), misprints: [{ printed: 'pors', shown: 'port' }] },
  paragraph('La mer est haute.'),
  heading('Chapitre II'),
  paragraph('Il pleut.'),
  heading('Chapitre IIL'),
  paragraph('Il fait beau.'),
];
const split = (blocks = BLOCKS, plan = PLAN) => splitHeaded(blocks, plan);

describe('livre dont chaque chapitre n’a qu’un numéro pour titre', () => {
  it('ouvre par sa préface, puis donne à chaque chapitre son numéro et ses premiers mots', () => {
    expect(split().parts).toEqual([
      {
        ...{ name: 'Vie du gardien', title: '' },
        chapters: [
          { id: '1.0', number: null, title: 'Préface' },
          { id: '1.1', number: 'I', title: '', start: 'Le port est loin' },
          { id: '1.2', number: 'II', title: '', start: 'Il pleut' },
          { id: '1.3', number: 'III', title: '', start: 'Il fait beau' },
        ],
      },
    ]);
  });

  it('garde chaque mot', () => {
    const { chapters, misprints } = split();
    expect(chapters).toEqual({
      '1.0': ['Vous m’avez demandé cette histoire.'],
      '1.1': ['Le port est loin.', 'La mer est haute.'],
      '1.2': ['Il pleut.'],
      '1.3': ['Il fait beau.'],
    });
    expect(misprints).toEqual([{ printed: 'pors', shown: 'port' }]);
  });

  it('refuse un chapitre sauté, vide, en trop ou en moins', () => {
    expect(() => split(BLOCKS.toSpliced(5, 2))).toThrow('« Chapitre IIL » à la place de « Chapitre II ».');
    expect(() => split(BLOCKS.toSpliced(0, 2))).toThrow('« Chapitre I » à la place de « Préface ».');
    expect(() => split(BLOCKS.toSpliced(6, 1))).toThrow('« Chapitre II » : aucun texte.');
    expect(() => split(BLOCKS.slice(0, 7))).toThrow('3 titres, 4 attendus.');
    expect(() => split([...BLOCKS, heading('Notes'), paragraph('Rien.')])).toThrow('5 titres, 4 attendus.');
  });
});
