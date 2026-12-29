import { describe, expect, it } from 'vitest';
import { openContentRuler, type MeasurableView } from '../../src/reading/content-ruler.ts';
import {
  anchorAtBlock,
  findBlockAt,
  locateAnchor,
  readAnchor,
  resolveAnchor,
} from '../../src/reading/reading-anchor.ts';
import type { ReadingBlock } from '../../src/reading/reading-types.ts';

const block = (id: string, partId: string, isPartTitle = false): ReadingBlock => ({
  id,
  partId,
  isPartTitle,
});

const BLOCKS = [
  block('introit', 'introit', true),
  block('introit-la', 'introit'),
  block('introit-fr', 'introit'),
  block('kyrie', 'kyrie', true),
  block('kyrie-la', 'kyrie'),
];

/** Haut de la vue qui défile, sous la barre d'état. */
const VIEW_TOP = 80;

/** Page affichée, défilée de `scrollY` : seuls comptent les écarts entre les hauteurs. */
function layOut(heights: readonly number[], scrollY = 0) {
  const start = VIEW_TOP - scrollY;
  const rects = heights.map((height, index) => ({
    y: start + heights.slice(0, index).reduce((sum, other) => sum + other, 0),
    height,
  }));
  let readings = 0;
  const content: MeasurableView = {
    getBoundingClientRect: () => ({ y: start, height: heights.reduce((sum, height) => sum + height, 0) }),
    children: {
      length: rects.length,
      item: (index) => {
        readings += 1;
        const rect = rects[index];
        return rect === undefined ? null : { getBoundingClientRect: () => rect };
      },
    },
    parentElement: { getBoundingClientRect: () => ({ y: VIEW_TOP, height: 800 }) },
  };
  return { content, countReadings: () => readings };
}

const ruleOver = (heights: readonly number[], scrollY = 0) =>
  openContentRuler(layOut(heights, scrollY).content, heights.length)!;

describe('la règle', () => {
  it('compte depuis le haut du contenu, défilé ou non', () => {
    for (const scrollY of [0, 250]) {
      const ruler = ruleOver([40, 200, 100], scrollY);
      expect(ruler.contentHeight).toBe(340);
      expect(ruler.frame(2)).toEqual({ top: 240, height: 100 });
    }
  });

  it('dit le défilement vu à l’écran, où que soit la page', () => {
    expect(ruleOver([40, 200, 100]).scrollY).toBe(0);
    expect(ruleOver([40, 200, 100], 250).scrollY).toBe(250);
  });

  it('refuse une page cachée, absente, ou qui ne montre pas encore tous ses blocs', () => {
    expect(openContentRuler(null, 3)).toBeNull();
    expect(openContentRuler(layOut([0, 0, 0]).content, 3)).toBeNull();
    expect(openContentRuler(layOut([40, 200]).content, 3)).toBeNull();
    expect(openContentRuler(layOut([]).content, 0)).toBeNull();
    expect(openContentRuler({ ...layOut([40]).content, parentElement: null }, 1)).toBeNull();
  });

  it('trouve un bloc parmi 300 en neuf mesures', () => {
    const page = layOut(Array.from({ length: 300 }, () => 100));
    const ruler = openContentRuler(page.content, 300)!;
    expect(findBlockAt(ruler, 0)).toBe(0);
    expect(findBlockAt(ruler, 100)).toBe(1);
    const before = page.countReadings();
    expect(findBlockAt(ruler, 17_350)).toBe(173);
    expect(page.countReadings() - before).toBeLessThanOrEqual(9);
    expect(findBlockAt(ruler, 99_999)).toBe(299);
  });
});

describe('la ligne lue', () => {
  const before = [40, 200, 100, 40, 300];
  const after = [50, 280, 140, 50, 420];

  it('garde la part du bloc quand le texte grandit', () => {
    const anchor = readAnchor(BLOCKS, ruleOver(before), 140);
    expect(anchor).toMatchObject({ blockId: 'introit-la', part: 0.5, offset: 0 });
    const place = locateAnchor(anchor, BLOCKS)!;
    expect(resolveAnchor(place.anchor, ruleOver(after).frame(place.index))).toBe(50 + 140);
  });

  it("garde sa distance au bloc qui commence sous le haut de l'écran", () => {
    const anchor = readAnchor(BLOCKS, ruleOver(before), 230);
    expect(anchor).toMatchObject({ blockId: 'introit-fr', part: 0, offset: 10 });
    expect(resolveAnchor(anchor, { top: 330, height: 140 })).toBe(320);
  });

  it('se relit au même endroit', () => {
    const ruler = ruleOver(before);
    for (const y of [0, 5, 39, 140, 230, 339, 500]) {
      const place = locateAnchor(readAnchor(BLOCKS, ruler, y), BLOCKS)!;
      expect(resolveAnchor(place.anchor, ruler.frame(place.index))).toBeCloseTo(y);
    }
  });

  it('suit son texte sous un autre nom : le bloc entier, son français, son latin', () => {
    const find = (lost: string, ...ids: readonly string[]) =>
      locateAnchor(
        { ...anchorAtBlock(lost), part: 0.5, fallbackIds: ['canon-8'] },
        [...ids, 'canon-8'].map((id) => block(id, 'canon')),
      )?.anchor;
    expect(find('canon-6-2', 'canon-5', 'canon-6')).toEqual(anchorAtBlock('canon-6'));
    expect(find('canon-6-2', 'canon-6-fr', 'canon-6-2-fr')).toEqual(anchorAtBlock('canon-6-2-fr'));
    expect(find('canon-6', 'canon-6-fr')).toEqual(anchorAtBlock('canon-6-fr'));
    expect(find('canon-6-fr', 'canon-6')).toEqual(anchorAtBlock('canon-6'));
    // Un autre bloc de la partie n'est pas le même texte.
    expect(find('canon-6', 'canon')).toEqual(anchorAtBlock('canon-8'));
  });

  it('passe au bloc suivant de la partie si le sien disparaît, sinon au titre', () => {
    const lost = readAnchor(BLOCKS, ruleOver(before), 140);
    const withoutLatin = BLOCKS.filter(({ id }) => id !== 'introit-la');
    expect(locateAnchor(lost, withoutLatin)).toEqual({ index: 1, anchor: anchorAtBlock('introit-fr') });
    const titles = BLOCKS.filter(({ isPartTitle }) => isPartTitle);
    expect(locateAnchor(lost, titles)).toEqual({ index: 0, anchor: anchorAtBlock('introit') });
    expect(locateAnchor(lost, [BLOCKS[3]!])).toBeNull();
  });

  it("laisse 12 dp au-dessus d'un titre où l'on arrive", () => {
    expect(resolveAnchor(anchorAtBlock('kyrie'), { top: 340, height: 40 })).toBe(328);
  });
});
