import { describe, expect, it } from 'vitest';
import { splitChapters, type ChapterPlan } from '../../src/books/split-chapters.ts';
import { centered, heading, paragraph } from './fake-book.ts';

const PLAN: ChapterPlan = {
  parts: [
    { heading: 'LIVRE PREMIER.', name: 'Livre premier', opening: 'AVANT-PROPOS.', count: 2, untitled: [2] },
    { heading: 'LIVRE SECOND.', name: 'Livre second', count: 1 },
  ],
  gaps: [],
  cutWords: [],
};
const BLOCKS = [
  heading('LIVRE PREMIER.'),
  heading('AVANT-PROPOS.'),
  paragraph('Avis au marin.'),
  heading('CHAPITRE PREMIER.'),
  { ...centered('La mer est ⟦grande⟧. — Le vent.'), misprints: [{ printed: 'vant', shown: 'vent' }] },
  { ...paragraph('Le bateau avance.'), misprints: [{ printed: 'avence', shown: 'avance' }] },
  paragraph('Il est petit.'),
  heading('CHAPITRE II.'),
  paragraph('Il souffle du nord, et le marin rentre la voile avant la nuit.'),
  heading('LIVRE SECOND.'),
  heading('CHAPITRE PREMIER.'),
  centered('Le sable.'),
  paragraph('Il est chaud.'),
];
const split = (blocks = BLOCKS, plan = PLAN) => splitChapters(blocks, plan);

describe('livre dont le titre de chaque chapitre suit son numéro', () => {
  it('prend l’avant-propos et les titres dans la page ; sans titre, la table montre les premiers mots', () => {
    expect(split().parts).toEqual([
      {
        ...{ name: 'Livre premier', title: '' },
        chapters: [
          { id: '1.0', number: null, title: 'Avant-propos' },
          { id: '1.1', number: 'I', title: 'La mer est grande. — Le vent' },
          { id: '1.2', number: 'II', title: '', start: 'Il souffle du nord, et le marin rentre la voile' },
        ],
      },
      { name: 'Livre second', title: '', chapters: [{ id: '2.1', number: 'I', title: 'Le sable' }] },
    ]);
  });

  it('garde le nom que le livre donne à ce qui ouvre une partie : une préface n’est pas un avant-propos', () => {
    const [first, second] = PLAN.parts;
    if (first === undefined || second === undefined) throw new Error('Deux parties attendues.');
    const plan = { ...PLAN, parts: [{ ...first, opening: 'PRÉFACE.' }, second] };
    const { parts } = split(BLOCKS.with(1, heading('PRÉFACE.')), plan);
    expect(parts[0]?.chapters[0]).toEqual({ id: '1.0', number: null, title: 'Préface' });
  });

  it('nomme prologue ce que le livre appelle ainsi', () => {
    const [first, second] = PLAN.parts;
    if (first === undefined || second === undefined) throw new Error('Deux parties attendues.');
    const plan = { ...PLAN, parts: [{ ...first, opening: 'PROLOGUE.' }, second] };
    const { parts, chapters } = split(BLOCKS.with(1, heading('PROLOGUE.')), plan);
    expect(parts[0]?.chapters[0]).toEqual({ id: '1.0', number: null, title: 'Prologue' });
    expect(chapters['1.0']).toEqual(['Avis au marin.']);
  });

  it('garde chaque alinéa, et les fautes que la source corrige, titres compris', () => {
    const { chapters, misprints } = split();
    expect(chapters).toEqual({
      '1.0': ['Avis au marin.'],
      '1.1': ['Le bateau avance.', 'Il est petit.'],
      '1.2': ['Il souffle du nord, et le marin rentre la voile avant la nuit.'],
      '2.1': ['Il est chaud.'],
    });
    expect(misprints.map(({ shown }) => shown)).toEqual(['vent', 'avance']);
  });

  it('dit ce que l’édition n’a pas, au début, au milieu ou à la fin d’un chapitre, et un avant-propos absent', () => {
    const [first, second] = PLAN.parts;
    if (first === undefined || second === undefined) throw new Error('Deux parties attendues.');
    const plan: ChapterPlan = {
      ...PLAN,
      parts: [first, { ...second, opening: { missing: 'L’avant-propos manque.' } }],
      gaps: [
        { chapter: '1.1', after: null, note: 'Le début manque.' },
        { chapter: '1.1', after: 'avance.', note: 'Le port manque.' },
        { chapter: '2.1', after: 'chaud.', note: 'La fin manque.' },
      ],
    };
    const { parts, chapters } = split(BLOCKS, plan);
    expect(parts[1]?.chapters[0]).toEqual({ id: '2.0', number: null, title: 'Avant-propos' });
    expect(chapters).toMatchObject({
      '1.1': [
        { missing: 'Le début manque.' },
        'Le bateau avance.',
        { missing: 'Le port manque.' },
        'Il est petit.',
      ],
      '2.0': [{ missing: 'L’avant-propos manque.' }],
      '2.1': ['Il est chaud.', { missing: 'La fin manque.' }],
    });
  });

  it('montre dans la table une partie que l’édition n’a pas, et le dit à sa place', () => {
    const [first, second] = PLAN.parts;
    if (first === undefined || second === undefined) throw new Error('Deux parties attendues.');
    const absent = { name: 'Livre troisième', absent: 'Le port manque à cette édition.' };
    const { parts, chapters } = split(BLOCKS, { ...PLAN, parts: [first, second, absent] });
    expect(parts[2]).toEqual({
      ...{ name: 'Livre troisième', title: '' },
      chapters: [{ id: '3.0', number: null, title: 'Absent de cette édition' }],
    });
    expect(chapters['3.0']).toEqual([{ missing: 'Le port manque à cette édition.' }]);
  });

  it('refuse une partie ou un chapitre sauté, en trop ou sans texte', () => {
    expect(() => split(BLOCKS.toSpliced(1, 2))).toThrow(
      'Livre premier : « CHAPITRE PREMIER. » à la place de « AVANT-PROPOS. ».',
    );
    expect(() => split(BLOCKS.toSpliced(3, 4))).toThrow(
      'Livre premier : « CHAPITRE II. » à la place de « CHAPITRE PREMIER. ».',
    );
    expect(() => split([...BLOCKS, heading('CHAPITRE II.')])).toThrow(
      '« CHAPITRE II. » à la place de la fin du livre.',
    );
    expect(() => split(BLOCKS.toSpliced(12, 1))).toThrow('Chapitre 2.1 : aucun texte.');
  });

  it('refuse un titre absent, ou qui se perdrait dans le texte', () => {
    expect(() => split(BLOCKS.toSpliced(11, 1))).toThrow('Chapitre 2.1 : aucun titre sous son numéro.');
    expect(() => split(BLOCKS.toSpliced(8, 0, centered('Le vent.')))).toThrow(
      'Chapitre 1.2 : un titre, alors que le plan n’en attend pas.',
    );
    expect(() => split(BLOCKS.toSpliced(1, 0, paragraph('Un mot.')))).toThrow(
      'Livre premier : un texte suit son titre, et se perdrait.',
    );
  });

  it('lit un livre dont la page ne donne pas le titre, quand la source met chaque chapitre à part', () => {
    const [first] = PLAN.parts;
    if (first === undefined) throw new Error('Une partie attendue.');
    const parts = [first, { name: 'Livre second', count: 1 }];
    const without = BLOCKS.filter(({ text }) => text !== 'LIVRE SECOND.');
    expect(split(without, { ...PLAN, parts })).toEqual(split());
  });
});
