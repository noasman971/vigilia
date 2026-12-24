// « ~ » joint une ligne à la suivante. Les trois premiers cas ont chacun fait perdre un mot ou un signe.
import { describe, expect, test } from 'vitest';
import { textOf } from '../src/index.ts';
import { describePieces, describeShown, ORDO, parse } from './support.ts';

describe('« ~ » en fin de ligne', () => {
  test('devant un jeton (Pasc2-0, Évangile) : la jointure s’arrête, le jeton reste', () => {
    const blocks = parse('et unus pastor.~\n$Laus tibi');
    expect(blocks.map((block) => block.kind)).toEqual(['text', 'token']);
    expect(blocks[1]!.token?.name).toBe('Laus tibi');
    expect(textOf(blocks[0]!)).toBe('et unus pastor.');
  });

  test('devant « V. » (Pent20-0, graduel) : le signe reste au milieu de la ligne', () => {
    const [block, ...others] = parse('in témpore opportúno.~\nV. Aperis tu manum');
    expect(others).toEqual([]);
    expect(describeShown(block!)).toEqual([
      'text:in témpore opportúno.',
      'text: ',
      'sign:versicle',
      'text:Aperis tu manum',
    ]);
  });

  test('« v.~ » seul (Quad6-0r, Évangile) : la lettrine passe à la ligne suivante, sans espace', () => {
    const [block, ...others] = parse('v.~\nPássio Dómini');
    expect(others).toEqual([]);
    expect(block).toMatchObject({ kind: 'text', opening: 'initial', line: 1, lineCount: 2 });
    expect(textOf(block!)).toBe('Pássio Dómini');
  });

  test('deux lignes, ou plus : une seule espace entre elles', () => {
    const [block] = parse('Cum transíret ~\nJesus~\nquoddam');
    expect(textOf(block!)).toBe('Cum transíret Jesus quoddam');
    expect(block).toMatchObject({ line: 1, lineCount: 3 });
  });

  test('une rubrique, puis ce qu’elle commande : un texte, avec sa rubrique', () => {
    const [block] = parse('!Jungit manus~\nv. Te ígitur', ORDO);
    expect(block).toMatchObject({ kind: 'text', opening: 'initial' });
    expect(describeShown(block!)).toEqual(['rubric:Jungit manus', 'text: ', 'text:Te ígitur']);
  });

  test('un texte, puis une ligne « r. » : elle ne donne pas son initiale au début', () => {
    const [block] = parse('V. Orémus pro Pontífice nostro~\nr. N.');
    expect(block).toMatchObject({ kind: 'versicle' });
    expect(block).not.toHaveProperty('opening');
  });

  test('sans suite, ou devant une ligne vide : rien à joindre', () => {
    expect(describePieces(parse('Amen.~')[0]!)).toEqual(['text:Amen.', 'mark:join']);
    expect(parse('Amen.~\n').map(describePieces)).toEqual([['text:Amen.', 'mark:join', 'mark:newline'], []]);
  });

  test('« ~ » en tête de ligne : ôté', () => {
    expect(textOf(parse('~Jesu Christe')[0]!)).toBe('Jesu Christe');
  });
});
