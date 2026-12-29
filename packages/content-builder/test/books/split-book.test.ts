import { describe, expect, it } from 'vitest';
import { splitBook } from '../../src/books/split-book.ts';
import type { SourceBlock } from '../../src/books/wikisource-html.ts';
import { BLOCKS, centered, heading, paragraph, PLAN } from './fake-book.ts';

const replaceBlock = (text: string, block: SourceBlock): SourceBlock[] =>
  BLOCKS.map((other) => (other.text === text ? block : other));

describe('découpage d’un livre', () => {
  it('rend les parties, et leurs chapitres avec les titres de la table imprimée', () => {
    expect(splitBook(BLOCKS, PLAN).parts).toEqual([
      {
        name: 'Partie une',
        title: 'De la mer.',
        chapters: [
          { id: '1.1', number: 'I', title: 'Qu’il faut ramer à l’aube.' },
          { id: '1.2', number: 'II', title: 'Du vent.' },
        ],
      },
      {
        name: 'Partie deux',
        title: 'De l’île.',
        chapters: [
          { id: '2.0', number: null, title: 'Appel à la terre.' },
          { id: '2.1', number: 'I', title: 'Du sable.' },
        ],
      },
    ]);
  });

  it('garde le texte seul : ni les titres, ni ce qui suit la fin du texte', () => {
    expect(splitBook(BLOCKS, PLAN).chapters).toEqual({
      '1.1': ['1. Le bateau est ⟦petit⟧.', 'La mer est grande.', '2. Il avance.'],
      '1.2': [{ centered: '⟦Voix du marin.⟧' }, 'Il souffle.'],
      '2.0': [{ centered: '⟦Voix du phare.⟧' }, 'Venez.'],
      '2.1': ['Il est chaud.'],
    });
  });

  it('refuse un titre dont la table change les mots, sauf si le plan le donne', () => {
    const blocks = replaceBlock('DU VENT.', centered('DES VENTS.'));
    expect(() => splitBook(blocks, PLAN)).toThrow(
      'Chapitre 1.2 : « DES VENTS. », « Du vent. » dans la table.',
    );
    const parts = splitBook(blocks, { ...PLAN, titles: { '1.2': 'Des vents.' } }).parts;
    expect(parts[0]?.chapters[1]?.title).toBe('Des vents.');
    expect(() => splitBook(blocks, { ...PLAN, titles: { '1.2': 'Des brises.' } })).toThrow('Chapitre 1.2');
  });

  it('refuse un chapitre en moins, ou un numéro qui saute', () => {
    expect(() =>
      splitBook(BLOCKS, { ...PLAN, parts: PLAN.parts.map((part) => ({ ...part, chapterCount: 3 })) }),
    ).toThrow('Partie une : 2 chapitres, 3 attendus.');
    expect(() => splitBook(replaceBlock('CHAPITRE II', heading('CHAPITRE III.')), PLAN)).toThrow(
      'Partie une : « CHAPITRE III. » à la place du chapitre II.',
    );
  });

  it('refuse un chapitre sans texte, ou dont la fin du texte n’est pas marquée', () => {
    expect(() =>
      splitBook(
        BLOCKS.filter(({ text }) => text !== 'Il est chaud.'),
        PLAN,
      ),
    ).toThrow('Chapitre 2.1 : aucun texte.');
    expect(() =>
      splitBook(
        BLOCKS.filter(({ text }) => text !== 'REMARQUES.'),
        PLAN,
      ),
    ).toThrow('Chapitre 1.2 : la fin du texte n’est pas marquée.');
  });

  it('refuse une suite d’alinéas à trous, sauf si le livre imprimé l’a', () => {
    const blocks = replaceBlock('2. Il avance.', paragraph('3. Il avance.'));
    expect(() => splitBook(blocks, PLAN)).toThrow('Chapitre 1.1 : alinéas numérotés 1, 3.');
    expect(splitBook(blocks, { ...PLAN, numbering: { '1.1': [1, 3] } }).chapters['1.1']).toHaveLength(3);
  });

  it('recolle un mot que la page imprimée coupe, si le plan le nomme : seul il sait s’il porte un trait d’union', () => {
    const blocks = replaceBlock('Il souffle.', paragraph('Il souf¬fle, là¬bas.'));
    const cutWords = ['souffle', 'là-bas'];
    expect(splitBook(blocks, { ...PLAN, cutWords }).chapters['1.2']?.[1]).toBe('Il souffle, là-bas.');
    expect(() => splitBook(blocks, { ...PLAN, cutWords: ['souffle'] })).toThrow(
      'Chapitre 1.2 : mot coupé par la page, « là- bas », absent du plan.',
    );
  });

  it('refuse un titre de partie que le plan écrit autrement que le livre', () => {
    expect(() => splitBook(replaceBlock('DE LA MER.', centered('DES MERS.')), PLAN)).toThrow(
      'Partie une : « DES MERS. », « De la mer. » dans le plan.',
    );
  });
});
