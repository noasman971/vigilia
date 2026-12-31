import { describe, expect, it } from 'vitest';
import { splitDiscourses, type DiscoursesPlan } from '../../src/books/split-discourses.ts';
import { centered, heading, paragraph } from './fake-book.ts';

const PLAN: DiscoursesPlan = {
  name: 'Les Discours',
  unit: 'catechesis',
  opening: { name: 'Avant le départ', count: 1 },
  counts: [2, 2],
  withoutFirstNumber: [2],
};
const BLOCKS = [
  heading('AVANT LE DÉPART'),
  centered('Discours aux marins'),
  paragraph('I. Le port est loin.'),
  heading('PREMIER DISCOURS'),
  centered('De la mer'),
  paragraph('« La mer est grande. »'),
  paragraph('I. Elle est bleue.'),
  paragraph('Et froide.'),
  { ...paragraph('II. Elle est salée.'), misprints: [{ printed: 'salèe', shown: 'salée' }] },
  heading('SECOND DISCOURS'),
  centered('Du vent'),
  paragraph('Il souffle.'),
  centered('Du nord.'),
  paragraph('II. Il tombe.'),
];
const split = (blocks = BLOCKS) => splitDiscourses(blocks, PLAN);

describe('recueil de discours aux alinéas numérotés', () => {
  it('un discours fait un chapitre ; celui qui ouvre le recueil n’a pas de numéro, et garde son titre', () => {
    const { parts, chapters, misprints } = split();
    expect(parts).toEqual([
      {
        ...{ name: 'Les Discours', title: '', unit: 'catechesis' },
        chapters: [
          { id: '1.0', number: null, title: 'Avant le départ' },
          { id: '1.1', number: 'I', title: 'De la mer' },
          { id: '1.2', number: 'II', title: 'Du vent' },
        ],
      },
    ]);
    expect(chapters['1.0']).toEqual([{ centered: 'Discours aux marins' }, 'I. Le port est loin.']);
    expect(chapters['1.1']).toHaveLength(4);
    expect(chapters['1.2']).toEqual(['Il souffle.', { centered: 'Du nord.' }, 'II. Il tombe.']);
    expect(misprints).toEqual([{ printed: 'salèe', shown: 'salée' }]);
  });

  it('refuse un alinéa qui manque, change de place ou est en trop', () => {
    expect(() => split(BLOCKS.toSpliced(6, 1))).toThrow('Chapitre 1.1 : alinéa I absent, ou pas à son rang.');
    expect(() => split(BLOCKS.toSpliced(13, 1))).toThrow('Chapitre 1.2 : alinéa II absent');
    expect(() => split([...BLOCKS, paragraph('III. Il revient.')])).toThrow(
      'Chapitre 1.2 : alinéa III après le dernier.',
    );
  });

  it('refuse un discours absent, ou sans titre', () => {
    expect(() => split(BLOCKS.slice(0, 9))).toThrow('2 discours, 3 attendus.');
    expect(() => split(BLOCKS.toSpliced(4, 1))).toThrow('« PREMIER DISCOURS » : aucun titre.');
  });
});
