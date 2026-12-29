import { describe, expect, it } from 'vitest';
import { planJump, type Jump } from '../../src/reading/jump-history.ts';
import { anchorAtBlock } from '../../src/reading/reading-anchor.ts';
import {
  findMarkBlocks,
  findNeighbourStep,
  findPartOf,
  findPartRanges,
  findStepOf,
} from '../../src/reading/reading-marks.ts';
import type { ReadingBlock, ReadingMark } from '../../src/reading/reading-types.ts';

const VIEWPORT = 700;
const jump = (arrow: Jump['arrow'], arrival: number, from = 'canon-12'): Jump => ({
  from: anchorAtBlock(from),
  fromStepId: 'canon',
  arrow,
  arrival,
});

describe('les sauts', () => {
  it("la flèche inverse défait la flèche si l'on a lu moins d'un écran", () => {
    const jumps = [jump(null, 1000, 'gloria-3'), jump(1, 5000)];
    expect(planJump(jumps, -1, 5600, VIEWPORT)).toEqual({
      kind: 'undo',
      to: anchorAtBlock('canon-12'),
      kept: [jumps[0]],
    });
    expect(planJump(jumps, -1, 5800, VIEWPORT)).toEqual({ kind: 'go', kept: jumps });
  });

  it('ne défait ni la même flèche, ni un saut fait depuis la liste', () => {
    expect(planJump([jump(1, 5000)], 1, 5000, VIEWPORT).kind).toBe('go');
    expect(planJump([jump(null, 5000)], -1, 5000, VIEWPORT).kind).toBe('go');
    expect(planJump([jump(1, 5000)], null, 5000, VIEWPORT).kind).toBe('go');
  });

  it('oublie les départs après trois écrans de lecture', () => {
    const jumps = [jump(null, 5000)];
    expect(planJump(jumps, null, 5000 + 3 * VIEWPORT, VIEWPORT)).toEqual({ kind: 'go', kept: jumps });
    expect(planJump(jumps, null, 5001 + 3 * VIEWPORT, VIEWPORT)).toEqual({ kind: 'go', kept: [] });
    expect(planJump([], 1, 0, VIEWPORT)).toEqual({ kind: 'go', kept: [] });
  });
});

const mark = (id: string, parentId: string | null = null): ReadingMark => ({
  id,
  title: id,
  titleLanguage: 'fr',
  parentId,
});
const block = (id: string, partId: string, isPartTitle = false): ReadingBlock => ({
  id,
  partId,
  isPartTitle,
});

describe('les repères', () => {
  const marks = [mark('kyrie'), mark('canon'), mark('canon-2', 'canon'), mark('pater')];
  const blocks = [
    block('titre', 'page'),
    block('kyrie-0', 'kyrie', true),
    block('gloria-omis', 'gloria'),
    block('canon-0', 'canon', true),
    block('canon-1', 'canon'),
    block('canon-2', 'canon'),
    block('pater-0', 'pater', true),
  ];

  it('commencent au premier bloc de leur partie, ou au bloc de leur nom', () => {
    expect(findMarkBlocks([...marks, mark('absent')], blocks)).toEqual([1, 3, 5, 6, -1]);
  });

  it('ne donnent de nappe ni au titre de la page, ni à une partie omise', () => {
    const ranges = findPartRanges(marks, blocks);
    expect([...ranges.keys()]).toEqual(['kyrie', 'canon', 'pater']);
    expect(ranges.get('canon')).toEqual({ first: 3, last: 5 });
  });

  it('mènent les flèches de partie en partie', () => {
    expect(findNeighbourStep(marks, 'canon-2', 1)?.id).toBe('pater');
    expect(findNeighbourStep(marks, 'canon-2', -1)?.id).toBe('kyrie');
    expect(findNeighbourStep(marks, 'kyrie', -1)).toBeNull();
    expect(findNeighbourStep(marks, 'pater', 1)).toBeNull();
    expect(findNeighbourStep(marks, 'inconnu', 1)).toBeNull();
    expect(findPartOf(marks, marks[2])?.id).toBe('canon');
    expect(findStepOf(marks, marks[2])?.id).toBe('canon');
    expect(findPartOf(marks, undefined)).toBeUndefined();
  });

  it('mènent les flèches de psaume en psaume, dans l’ordre de la feuille des parties', () => {
    const step = (id: string): ReadingMark => ({ ...mark(id, 'psalmody'), isStep: true });
    const office = [mark('opening'), mark('psalmody'), step('psalmody-2'), step('psalmody-9'), mark('hymn')];
    const walk = (from: string, direction: -1 | 1): string[] => {
      const next = findNeighbourStep(office, from, direction)?.id;
      return next === undefined ? [] : [next, ...walk(next, direction)];
    };
    const order = office.map(({ id }) => id);
    expect(walk('opening', 1)).toEqual(order.slice(1));
    expect(walk('hymn', -1)).toEqual(order.slice(0, -1).reverse());
    expect(findStepOf(office, office[3])?.id).toBe('psalmody-9');
    expect(findPartOf(office, office[3])?.id).toBe('psalmody');
  });
});
