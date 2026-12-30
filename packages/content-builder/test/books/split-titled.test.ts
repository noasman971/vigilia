import { describe, expect, it } from 'vitest';
import { splitTitled, type TitledPlan } from '../../src/books/split-titled.ts';
import { heading, paragraph } from './fake-book.ts';

const PLAN: TitledPlan = {
  parts: [
    { heading: 'LIVRE PREMIER', name: 'Livre premier', count: 2 },
    { heading: 'LIVRE SECOND', name: 'Livre second', count: 1 },
  ],
  cutWords: [],
};
const BLOCKS = [
  heading('LIVRE PREMIER'),
  paragraph('La mer. — Le vent.'),
  heading('I La mer est grande.'),
  { ...paragraph('Le bateau avance.'), misprints: [{ printed: 'avence', shown: 'avance' }] },
  paragraph('Il est petit.'),
  heading('II D’où vient le vent ?'),
  paragraph('Il souffle.'),
  heading('LIVRE SECOND'),
  paragraph('L’île.'),
  heading('I Le sable'),
  paragraph('Il est chaud.'),
];
const split = (blocks = BLOCKS) => splitTitled(blocks, PLAN);

describe('livre dont chaque partie et chaque chapitre a son titre', () => {
  it('prend le sommaire de la partie et le titre du chapitre dans la page, sans leur point final', () => {
    expect(split().parts).toEqual([
      {
        ...{ name: 'Livre premier', title: 'La mer. — Le vent' },
        chapters: [
          { id: '1.1', number: 'I', title: 'La mer est grande' },
          { id: '1.2', number: 'II', title: 'D’où vient le vent ?' },
        ],
      },
      { name: 'Livre second', title: 'L’île', chapters: [{ id: '2.1', number: 'I', title: 'Le sable' }] },
    ]);
  });

  it('garde chaque alinéa, et les fautes que la source corrige', () => {
    const { chapters, misprints } = split();
    expect(chapters).toEqual({
      '1.1': ['Le bateau avance.', 'Il est petit.'],
      '1.2': ['Il souffle.'],
      '2.1': ['Il est chaud.'],
    });
    expect(misprints).toEqual([{ printed: 'avence', shown: 'avance' }]);
  });

  it('un titre n’a pas d’italique : la table et la page ne la montreraient pas', () => {
    const { parts } = split(BLOCKS.with(2, heading('I Il lit le ⟦Journal de bord⟧.')));
    expect(parts[0]?.chapters[0]?.title).toBe('Il lit le Journal de bord');
  });

  it('refuse une partie ou un chapitre sauté, en trop ou sans texte', () => {
    expect(() => split(BLOCKS.toSpliced(2, 3))).toThrow(
      'Livre premier : « II D’où vient le vent ? » à la place du chapitre I.',
    );
    expect(() => split(BLOCKS.toSpliced(5, 2))).toThrow(
      'Livre premier : « LIVRE SECOND » à la place du chapitre II.',
    );
    expect(() => split(BLOCKS.slice(0, 7))).toThrow('« fin du texte » à la place de « LIVRE SECOND ».');
    expect(() => split([...BLOCKS, heading('II La plage')])).toThrow(
      '« II La plage » à la place de la fin du livre.',
    );
    expect(() => split(BLOCKS.toSpliced(6, 1))).toThrow('Chapitre 1.2 : aucun texte.');
  });

  it('refuse un sommaire absent, ou suivi d’un texte qui se perdrait', () => {
    expect(() => split(BLOCKS.toSpliced(1, 1))).toThrow(
      'Livre premier : 0 alinéa avant le chapitre I, 1 attendu.',
    );
    expect(() => split(BLOCKS.toSpliced(1, 0, paragraph('Un mot.')))).toThrow(
      'Livre premier : 2 alinéas avant le chapitre I, 1 attendu.',
    );
  });
});
