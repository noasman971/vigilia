import { describe, expect, test } from 'vitest';
import { groupBlocks, textOf, type MarkupContext } from '../src/index.ts';
import { ORDO, parse, PROPER } from './support.ts';

/** Groupes, paragraphes et lignes d'un texte. */
const group = (source: string, context: MarkupContext = PROPER): string[][][] =>
  groupBlocks(parse(source, context)).map(({ paragraphs }) =>
    paragraphs.map((blocks) => blocks.map((block) => textOf(block))),
  );

describe('groupBlocks', () => {
  test('« _ » ferme le groupe ; la ligne vide ne compte pas', () => {
    expect(group('Orémus\n\nDeus\n_\nPater')).toEqual([[['Orémus', 'Deus']], [['Pater']]]);
  });

  test('une rubrique va avec ce qu’elle commande, pas avec ce qui précède', () => {
    expect(group('!Isa 9:6\nv. Puer natus\n!Ps 97:1\nCantáte')).toEqual([
      [['Isa 9:6'], ['Puer natus']],
      [['Ps 97:1'], ['Cantáte']],
    ]);
  });

  test('deux annonces de suite restent ensemble', () => {
    expect(group('Deus\n!!Sequentia\n!Flectamus\nVíctimæ')).toEqual([
      [['Deus']],
      [['Sequentia'], ['Flectamus'], ['Víctimæ']],
    ]);
  });

  test('une lettrine ouvre un groupe après un texte dit', () => {
    expect(group('v. Deus\nv. Pater')).toEqual([[['Deus']], [['Pater']]]);
  });

  test('ligne nue après un texte ou un verset : même strophe', () => {
    expect(group('v. Veni\net emítte\nV. Lava\nquod est')).toEqual([
      [
        ['Veni', 'et emítte'],
        ['Lava', 'quod est'],
      ],
    ]);
  });

  test('ligne nue après un répons, ou « r. » : nouveau paragraphe', () => {
    expect(group('R. Amen\nDeus\nr. Per Dóminum')).toEqual([[['Amen'], ['Deus'], ['Per Dóminum']]]);
  });

  test('la consécration ouvre son groupe et porte un texte dit', () => {
    expect(group('v. Qui prídie\n!!!HOC EST\n!Genuflectit', ORDO)).toEqual([
      [['Qui prídie']],
      [['HOC EST']],
      [['Genuflectit']],
    ]);
  });

  test('un texte absent tient la place d’un texte dit', () => {
    expect(group('⟦manquant a:b⟧\n!Isa 9:6')).toEqual([[['']], [['Isa 9:6']]]);
  });

  test('rien à grouper', () => {
    expect(group('\n_\n')).toEqual([]);
  });
});
