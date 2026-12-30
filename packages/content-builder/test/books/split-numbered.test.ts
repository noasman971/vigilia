import { describe, expect, it } from 'vitest';
import { splitNumbered, type NumberedPlan } from '../../src/books/split-numbered.ts';
import { centered, heading, paragraph } from './fake-book.ts';

const PLAN: NumberedPlan = {
  parts: [
    { name: 'Premier voyage', count: 2 },
    { name: 'Second voyage', count: 1 },
  ],
  cutWords: ['souffle'],
};
const BLOCKS = [
  heading('PREMIER VOYAGE.'),
  paragraph('I. ⟦Le vent⟧ souf¬fle toujours très fort au large de la grande île, et la mer est haute.'),
  { ...paragraph('Il pleut.'), misprints: [{ printed: 'pleux', shown: 'pleut' }] },
  paragraph('II. Le port !'),
  centered('Lettre du gardien.'),
  heading('SECOND VOYAGE.'),
  paragraph('I. Il fait beau.'),
];
const split = (blocks = BLOCKS, plan = PLAN) => splitNumbered(blocks, plan);

describe('livre aux chapitres numérotés dans le texte, sans titre', () => {
  it('coupe à chaque numéro, et donne les premiers mots de chaque chapitre', () => {
    expect(split().parts).toEqual([
      {
        ...{ name: 'Premier voyage', title: '' },
        chapters: [
          { id: '1.1', number: 'I', title: '', start: 'Le vent souffle toujours très fort au large de la' },
          { id: '1.2', number: 'II', title: '', start: 'Le port' },
        ],
      },
      {
        ...{ name: 'Second voyage', title: '' },
        chapters: [{ id: '2.1', number: 'I', title: '', start: 'Il fait beau' }],
      },
    ]);
  });

  it('garde chaque mot, sauf le numéro, que l’app montre en tête', () => {
    const { chapters, misprints } = split();
    expect(chapters).toEqual({
      '1.1': [
        '⟦Le vent⟧ souffle toujours très fort au large de la grande île, et la mer est haute.',
        'Il pleut.',
      ],
      '1.2': ['Le port !', { centered: 'Lettre du gardien.' }],
      '2.1': ['Il fait beau.'],
    });
    expect(misprints).toEqual([{ printed: 'pleux', shown: 'pleut' }]);
  });

  it('refuse un numéro sauté, répété ou manquant, et un texte avant le premier', () => {
    const change = (from: string, to: string) =>
      BLOCKS.map((block) => ({ ...block, text: block.text.replace(from, to) }));
    expect(() => split(change('II. Le port', 'I. Le port'))).toThrow(
      'Premier voyage : chapitre « I » à la place de « II ».',
    );
    expect(() => split(change('II. Le port', 'Le port'))).toThrow('Premier voyage : 1 chapitre, 2 attendus.');
    expect(() => split(change('I. ⟦Le vent⟧', '⟦Le vent⟧'))).toThrow(
      'Premier voyage : texte avant le chapitre I.',
    );
  });

  describe('numéros que le livre imprimé n’a pas, ou écrit mal', () => {
    const DIALOGUE = [
      heading('ENTRETIEN DU GARDIEN AVEC LE VENT.'),
      paragraph('— Qui souffle ?'),
      paragraph('II. — Moi, dit le vent.'),
      paragraph('Il pleut.'),
      paragraph('VI. Le port.'),
      paragraph('V.Le quai.'),
    ];
    const part = {
      ...{ name: 'Entretien avec le vent', heading: 'Entretien du gardien avec le vent', count: 5 },
      ...{ startsUnnumbered: true, skipped: [3], misnumbered: { 4: 'VI' } },
    };

    it('garde les numéros du livre : le texte d’un numéro passé suit celui d’avant', () => {
      const { parts, chapters } = split(DIALOGUE, { parts: [part], cutWords: [] });
      expect(parts[0]?.name).toBe('Entretien avec le vent');
      expect(parts[0]?.chapters.map(({ id, number }) => [id, number])).toEqual([
        ['1.1', 'I'],
        ['1.2', 'II'],
        ['1.4', 'IV'],
        ['1.5', 'V'],
      ]);
      expect(chapters).toEqual({
        '1.1': ['— Qui souffle ?'],
        '1.2': ['— Moi, dit le vent.', 'Il pleut.'],
        '1.4': ['Le port.'],
        '1.5': ['Le quai.'],
      });
    });

    it('refuse un saut ou un numéro faux que le plan ne dit pas', () => {
      const without = (changes: object) => () =>
        split(DIALOGUE, { parts: [{ ...part, ...changes }], cutWords: [] });
      expect(without({ skipped: [] })).toThrow('chapitre « VI » à la place de « III ».');
      expect(without({ misnumbered: {} })).toThrow('chapitre « VI » à la place de « IV ».');
      expect(without({ startsUnnumbered: false })).toThrow('texte avant le chapitre I.');
    });
  });

  it('refuse une partie absente, en trop ou déplacée', () => {
    expect(() => split(BLOCKS.slice(0, 5))).toThrow('1 partie, 2 attendues.');
    expect(() => split([...BLOCKS.slice(5), ...BLOCKS.slice(0, 5)])).toThrow(
      '« SECOND VOYAGE. » à la place de « Premier voyage ».',
    );
  });
});
