import { describe, expect, it } from 'vitest';
import { splitHomilies, type HomiliesPlan } from '../../src/books/split-homilies.ts';
import { heading, paragraph } from './fake-book.ts';

const PLAN: HomiliesPlan = {
  name: 'Homélies',
  homilies: [
    { title: 'Sur la mer', count: 2 },
    { title: 'Sur le vent', count: 1 },
  ],
  cutWords: [],
};
const BLOCKS = [
  heading('1.'),
  { ...paragraph('La mer est grande.'), misprints: [{ printed: 'mèr', shown: 'mer' }] },
  paragraph('Elle est calme.'),
  heading('2.'),
  paragraph('Le bateau avance.'),
  heading('1.'),
  paragraph('Il souffle.'),
];
const split = (blocks = BLOCKS) => splitHomilies(blocks, PLAN);

describe('livre fait d’homélies', () => {
  it('un chapitre par homélie, sous son numéro et son titre', () => {
    expect(split().parts).toEqual([
      {
        ...{ name: 'Homélies', title: '', unit: 'homily' },
        chapters: [
          { id: '1.1', number: 'I', title: 'Sur la mer' },
          { id: '1.2', number: 'II', title: 'Sur le vent' },
        ],
      },
    ]);
  });

  it('garde chaque mot, et le numéro de chaque passage au milieu de la page', () => {
    const { chapters, misprints } = split();
    expect(chapters).toEqual({
      '1.1': [
        ...[{ centered: '1' }, 'La mer est grande.', 'Elle est calme.'],
        ...[{ centered: '2' }, 'Le bateau avance.'],
      ],
      '1.2': [{ centered: '1' }, 'Il souffle.'],
    });
    expect(misprints).toEqual([{ printed: 'mèr', shown: 'mer' }]);
  });

  it('met le verset expliqué en tête ; sans titre, la table montre les premiers mots', () => {
    const [sea, wind] = PLAN.homilies;
    if (sea === undefined || wind === undefined) throw new Error('Deux homélies attendues.');
    const homilies = [
      { ...sea, title: '' },
      { ...wind, verse: '« Le vent souffle où il veut. »' },
    ];
    const { parts, chapters } = splitHomilies(BLOCKS, { ...PLAN, homilies });
    expect(parts[0]?.chapters).toEqual([
      { id: '1.1', number: 'I', title: '', start: 'La mer est grande' },
      { id: '1.2', number: 'II', title: 'Sur le vent' },
    ]);
    expect(chapters['1.2']).toEqual(['« Le vent souffle où il veut. »', { centered: '1' }, 'Il souffle.']);
  });

  it('refuse un passage sauté, vide, en trop ou en moins', () => {
    expect(() => split(BLOCKS.toSpliced(3, 2))).toThrow('Sur la mer : « 1. » à la place de « 2. ».');
    expect(() => split(BLOCKS.toSpliced(4, 1))).toThrow('Sur la mer, 2 : aucun texte.');
    expect(() => split(BLOCKS.slice(0, 5))).toThrow('2 passages, 3 attendus.');
    expect(() => split([...BLOCKS, heading('2.'), paragraph('Fin.')])).toThrow('4 passages, 3 attendus.');
  });
});
