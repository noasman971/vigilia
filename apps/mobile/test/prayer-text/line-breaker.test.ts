// Coupe des premières lignes : aucun caractère perdu, aucune ligne trop large, coupure aux seules espaces.
import { describe, expect, test } from 'vitest';
import { FACES } from '../../src/prayer-text/font-metrics.generated.ts';
import {
  breakHead,
  joinRuns,
  measureRuns,
  measureText,
  sliceRuns,
  type StyledRun,
} from '../../src/prayer-text/line-breaker.ts';

const SIZE = 20;
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const plain = (text: string): StyledRun => ({ text, face: 'regular' });

/** Texte factice en trois styles, sans mot plus large qu'une ligne de 90 dp. */
const RUNS: readonly StyledRun[] = [
  { text: 'orem', face: 'smallCaps', letterSpacingEm: 0.03 },
  plain(' ipsum dolor sit amet, consectetur '),
  { text: 'adipiscing elit,', face: 'italic', sizeRatio: 0.88 },
  plain(' sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.'),
];

const cut = (runs: readonly StyledRun[], widths: readonly number[]) => {
  const ends = breakHead(runs, widths, SIZE, FACES);
  const lines = ends.map((end, index) => sliceRuns(runs, ends[index - 1] ?? 0, end));
  return { ends, lines, tail: sliceRuns(runs, ends.at(-1) ?? 0, joinRuns(runs).length) };
};

describe('breakHead et sliceRuns', () => {
  test('ne perd ni caractère ni style, quelle que soit la largeur', () => {
    for (let width = 90; width <= 700; width += 7) {
      const { lines, tail } = cut(RUNS, [width + 20, width, width]);
      const pieces = [...lines, tail].flat();
      expect(joinRuns(pieces)).toBe(joinRuns(RUNS));
      for (const run of RUNS) {
        const same = pieces.filter(({ face, sizeRatio }) => face === run.face && sizeRatio === run.sizeRatio);
        expect(joinRuns(same)).toContain(run.text.trim().split(' ')[0]);
      }
    }
  });

  test('remplit chaque ligne sans la dépasser', () => {
    for (let width = 90; width <= 700; width += 7) {
      const { lines, tail } = cut(RUNS, [width, width, width]);
      const rows = [...lines, tail];
      lines.forEach((line, index) => {
        expect(measureRuns(line, FACES) * SIZE).toBeLessThanOrEqual(width);
        const rest = joinRuns(rows.slice(index + 1).flat());
        if (rest === '') return;
        expect(joinRuns(line).endsWith(' ')).toBe(true);
        // Le mot suivant ne tenait plus.
        const nextWord = plain(rest.split(' ')[0] ?? '');
        expect((measureRuns([...line, nextWord], FACES) + 0.2) * SIZE).toBeGreaterThan(width);
      });
    }
  });

  test('un mot plus large que sa ligne y reste seul', () => {
    const { lines } = cut([plain('honorificabilitudinitatibus et cetera')], [40, 40]);
    expect(lines.map(joinRuns)).toEqual(['honorificabilitudinitatibus ', 'et ']);
  });

  test('un texte court finit dans ses lignes de tête', () => {
    expect(cut([plain('lorem ipsum')], [300, 300, 300])).toMatchObject({ ends: [11], tail: [] });
    expect(cut([], [300])).toEqual({ ends: [], lines: [], tail: [] });
  });

  test('ne coupe pas à une espace insécable', () => {
    const runs = [plain(`lorem ipsum${NO_BREAK_SPACE}* dolor`)];
    const width = measureRuns([plain('lorem ipsum')], FACES) * SIZE + 1;
    expect(cut(runs, [width]).lines.map(joinRuns)).toEqual(['lorem ']);
  });
});

describe('measureText', () => {
  test('compte le corps et l’interlettrage du morceau', () => {
    const style = plain('');
    const width = measureText('amen', style, FACES);
    expect(measureText('amen', { ...style, sizeRatio: 0.5 }, FACES)).toBeCloseTo(width / 2);
    expect(measureText('amen', { ...style, letterSpacingEm: 0.1 }, FACES)).toBeCloseTo(width + 0.4);
  });

  test('compte le crénage', () => {
    const [a, v] = ['A', 'V'].map((letter) => measureText(letter, plain(''), FACES));
    expect(measureText('AV', plain(''), FACES)).toBeLessThan((a ?? 0) + (v ?? 0));
  });

  test('donne un demi-cadratin à un caractère inconnu', () => {
    expect(measureText('漢', plain(''), FACES)).toBe(0.5);
  });
});
