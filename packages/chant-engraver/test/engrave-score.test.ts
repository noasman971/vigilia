import { afterEach, describe, expect, test, vi } from 'vitest';
import { engraveScore, EngravingError, type LayoutOptions } from '../src/index.ts';
import * as scoreLayout from '../src/score-layout.ts';
import { FAKE_FONT_METRICS } from './support/fake-font.ts';
import { TEST_SCALE } from './support/test-scale.ts';

const OPTIONS: LayoutOptions = {
  width: 340,
  fontMetrics: FAKE_FONT_METRICS,
  fontFamily: 'Police de test',
  lyricSize: 16,
};
const engrave = (body: string, options: Partial<LayoutOptions> = {}) =>
  engraveScore(`name: Essai;\n%%\n${body}`, { ...OPTIONS, ...options });

/** Ordonnée la plus basse d'un texte, en suivant les translations des groupes ouverts. */
function findLowestBaseline(svg: string): number {
  const shifts: number[] = [];
  let lowest = 0;
  for (const [tag, closing, name, attributes = ''] of svg.matchAll(/<(\/?)(\w+)([^>]*)>/g)) {
    if (closing) shifts.pop();
    else {
      const shift = Number(/translate\([^,]+,([^)]+)\)/.exec(attributes)?.[1] ?? 0);
      if (!tag.endsWith('/>')) shifts.push(shift);
      const y = Number(/ y="([^"]+)"/.exec(attributes)?.[1] ?? 0);
      if (name === 'text') lowest = Math.max(lowest, y + shifts.reduce((sum, value) => sum + value, 0));
    }
  }
  return lowest;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('engraveScore', () => {
  test('dessine la gamme de test à la largeur demandée', () => {
    const score = engraveScore(TEST_SCALE, OPTIONS);
    expect(score.name).toBe('Gamme de test (pas un chant)');
    expect(score.width).toBe(340);
    expect(score.svg).toContain('viewBox="0 0 340 ');
    expect(score.svg).toContain('aria-label="Gamme de test (pas un chant)"');
    expect(score.svg).toContain('font-family="Police de test"');
  });

  test('une largeur plus petite donne plus de lignes, sans perdre de texte', () => {
    const wide = engraveScore(TEST_SCALE, { ...OPTIONS, width: 900 });
    const narrow = engraveScore(TEST_SCALE, { ...OPTIONS, width: 260 });
    expect(narrow.height).toBeGreaterThan(wide.height);
    const readLetters = (svg: string): string => svg.replace(/<[^>]*>|[\s-]/g, '').replace('test', '');
    expect(readLetters(narrow.svg)).toBe(readLetters(wide.svg));
  });

  test('donne toujours le même fichier', () => {
    expect(engraveScore(TEST_SCALE, OPTIONS).svg).toBe(engraveScore(TEST_SCALE, OPTIONS).svg);
  });

  test('ne garde ni feuille de style, ni script, ni couleur figée, ni repère interne', () => {
    const { svg } = engraveScore(TEST_SCALE, OPTIONS);
    expect(svg).not.toMatch(/<style|<script| class=| style=| source|xlink|#000|#fff|#d00|undefined|NaN/);
  });

  test('chaque signe utilisé est défini dans le même fichier', () => {
    const { svg } = engraveScore(TEST_SCALE, OPTIONS);
    const used = [...svg.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(30);
    for (const id of used) expect(svg).toContain(`id="${id}"`);
  });

  test('une note creuse est percée : le fond de l’écran se voit', () => {
    expect(engrave('(c4) do(gr) (::)').svg).toContain('fill-rule="evenodd"');
    expect(engrave('(c4) do(g) (::)').svg).not.toContain('fill-rule');
  });

  test('garde l’italique', () => {
    expect(engrave('(c4) do(g) <i>ij.</i>(h) (::)').svg).toContain('<tspan font-style="italic">ij.</tspan>');
  });

  test('protège le titre et le texte', () => {
    const { svg } = engraveScore('name: A "B" & <C>;\n%%\n(c4) do(c) & re(d)', OPTIONS);
    expect(svg).toContain('aria-label="A &quot;B&quot; &amp; &lt;C&gt;"');
    expect(svg).toContain('&amp;');
  });

  test('le bas des lettres de la dernière ligne n’est pas coupé', () => {
    const { svg, height } = engraveScore(TEST_SCALE, OPTIONS);
    expect(findLowestBaseline(svg) + FAKE_FONT_METRICS.descent * OPTIONS.lyricSize).toBeLessThanOrEqual(
      height,
    );
  });

  test('garde l’échelle exacte des signes d’exsurge', () => {
    expect(engraveScore(TEST_SCALE, OPTIONS).svg).toContain('transform="scale(0.0625)"');
  });

  test('refuse une syllabe plus large que la partition', () => {
    const body = '(c4) do(c) abcdefghijklmnopqrst(d) re(e) (::)';
    expect(() => engrave(body, { width: 100 })).toThrow(/ne tient pas/);
    expect(engrave(body, { width: 200 }).width).toBe(200);
  });

  test('refuse un dessin qui perd une note', () => {
    const layoutScore = scoreLayout.layoutScore;
    vi.spyOn(scoreLayout, 'layoutScore').mockImplementation((score, options) => {
      const drawing = layoutScore(score, options);
      return { ...drawing, staffPositions: drawing.staffPositions.slice(1) };
    });
    expect(() => engrave('(c4) do(c) re(d)')).toThrow(EngravingError);
  });

  test('refuse un dessin qui change le texte', () => {
    const layoutScore = scoreLayout.layoutScore;
    vi.spyOn(scoreLayout, 'layoutScore').mockImplementation((score, options) =>
      layoutScore({ ...score, body: score.body.replace('re', 'ra') }, options),
    );
    expect(() => engrave('(c4) do(c) re(d)')).toThrow(/Texte/);
  });
});
