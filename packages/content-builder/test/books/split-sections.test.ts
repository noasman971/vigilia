import { describe, expect, it } from 'vitest';
import { splitSections, type SectionPlan } from '../../src/books/split-sections.ts';
import { centered, heading, paragraph } from './fake-book.ts';

const NOTE = 'Il manque ici la page du phare : elle était mouillée.';
const PLAN: SectionPlan = {
  parts: [
    {
      name: 'Lettre au port',
      title: '',
      unit: 'section',
      opening: 'Lettre au port',
      count: 2,
    },
  ],
  numbered: /^(\d+)[o°] (.+)$/u,
  gaps: [{ chapter: '1.2', after: 'jusqu’au phare. »', note: NOTE }],
  cutWords: ['souffle'],
};
const BLOCKS = [
  heading('LETTRE AU PORT.'),
  paragraph('⟦Le marin au port, salut.⟧'),
  heading('1o Du départ.'),
  { ...paragraph('Le vent souf¬fle.'), misprints: [{ printed: 'vant', shown: 'vent' }] },
  heading('2° Du retour.'),
  paragraph('« Il ira jusqu’au phare. »'),
  centered('Fin.'),
];
const without = (text: string) => BLOCKS.filter((block) => block.text !== text);

describe('livre découpé par les titres de sa page', () => {
  it('rend les parties et leurs sections, dans l’ordre du plan', () => {
    expect(splitSections(BLOCKS, PLAN).parts).toEqual([
      {
        ...{ name: 'Lettre au port', title: '', unit: 'section' },
        chapters: [
          { id: '1.0', number: null, title: 'Lettre au port' },
          { id: '1.1', number: '1', title: 'Du départ.' },
          { id: '1.2', number: '2', title: 'Du retour.' },
        ],
      },
    ]);
  });

  it('garde chaque mot, recolle ceux que la page coupe, et relève les fautes corrigées', () => {
    const { chapters, misprints } = splitSections(BLOCKS, PLAN);
    expect(chapters['1.0']).toEqual(['⟦Le marin au port, salut.⟧']);
    expect(chapters['1.1']).toEqual(['Le vent souffle.']);
    expect(misprints).toEqual([{ printed: 'vant', shown: 'vent' }]);
    expect(() => splitSections(BLOCKS, { ...PLAN, cutWords: [] })).toThrow('Chapitre 1.1 : mot coupé');
  });

  it('dit, à sa place, ce qui manque au livre', () => {
    expect(splitSections(BLOCKS, PLAN).chapters['1.2']).toEqual([
      '« Il ira jusqu’au phare. »',
      { missing: NOTE },
      { centered: 'Fin.' },
    ]);
  });

  it('refuse une lacune dont la place n’est pas trouvée, ou l’est deux fois', () => {
    const changed = BLOCKS.map((block) =>
      block.text.startsWith('« Il ira') ? paragraph('Il ira au phare.') : block,
    );
    expect(() => splitSections(changed, PLAN)).toThrow(
      'Chapitre 1.2 : « jusqu’au phare. » » finit 0 alinéa, un seul attendu.',
    );
    const twice = [...BLOCKS, paragraph('Encore jusqu’au phare. »')];
    expect(() => splitSections(twice, PLAN)).toThrow('finit 2 alinéa');
  });

  it('refuse un titre absent, en trop, ou changé', () => {
    expect(() => splitSections(without('1o Du départ.'), PLAN)).toThrow(
      'Lettre au port : « 2° Du retour. » à la place du titre 1.',
    );
    expect(() => splitSections([...BLOCKS, heading('3° Du port.')], PLAN)).toThrow(
      '« 3° Du port. » à la place de la fin du livre.',
    );
    expect(() => splitSections(BLOCKS.slice(0, 4), PLAN)).toThrow(
      'Lettre au port : la page finit avant le titre 2.',
    );
  });

  it('refuse un texte avant le premier titre, et une section vide', () => {
    expect(() => splitSections([paragraph('Avis.'), ...BLOCKS], PLAN)).toThrow(
      'Texte avant le premier titre',
    );
    expect(() => splitSections(without('Le vent souf¬fle.'), PLAN)).toThrow('Chapitre 1.1 : aucun texte.');
  });

  it('refuse une ouverture d’un autre nom, et une lacune dans un chapitre absent', () => {
    const [part] = PLAN.parts;
    if (part === undefined) throw new Error('plan vide');
    expect(() => splitSections(BLOCKS, { ...PLAN, parts: [{ ...part, opening: 'Lettre à l’île' }] })).toThrow(
      'Lettre au port : « LETTRE AU PORT. » à la place de « Lettre à l’île ».',
    );
    const gaps = [{ chapter: '2.1', after: '.', note: NOTE }];
    expect(() => splitSections(BLOCKS, { ...PLAN, gaps })).toThrow('Lacune dans un chapitre absent : 2.1.');
  });
});
