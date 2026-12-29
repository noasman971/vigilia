// Légende des signes : ceux que la page montre, en peu de lignes.
import { parseMarkup } from '@vigilia/text-markup';
import { describe, expect, test } from 'vitest';
import { buildDisplayBlocks } from '../../src/prayer-text/display-blocks.ts';
import { FACES } from '../../src/prayer-text/font-metrics.generated.ts';
import { breakHead } from '../../src/prayer-text/line-breaker.ts';
import {
  LEGEND_TRACKING_EM,
  PASSION_VOICES_TEXT,
  writeSignLegend,
} from '../../src/prayer-text/sign-legend.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import { TYPE } from '../../src/theme/typography.ts';
import { protectFrenchSpacing } from '../../src/ui/french-spacing.ts';

const write = (...lines: string[]) => {
  const blocks = parseMarkup(lines.join('\n'), { domain: 'missa', parentheses: 'rubric' });
  const passages = [{ blocks, isProper: false }];
  return writeSignLegend(
    buildDisplayBlocks({ id: 'part', heading: null, isCanon: false, passages }, DEFAULT_SETTINGS),
  );
};

const EVERY_DAY = ['O. Lorem.', 'R. Ipsum.', 'V. Dolor.', 'M. Sit.', 'S. Amet.'];

describe('writeSignLegend', () => {
  test('nomme les signes de la page, toujours dans le même ordre', () => {
    expect(write(...EVERY_DAY)).toBe('S. : prêtre. M. : servant. O. : tous. ℣ : verset. ℟ : répons.');
    expect(write(...EVERY_DAY, 'D. Lorem.')).toContain('M. : servant. D. : diacre. O. : tous.');
  });

  test('lit aussi les signes d’une strophe ; se tait sans signe connu', () => {
    expect(write('V. Lorem', 'ipsum dolor', 'sit amet.')).toBe('℣ : verset.');
    expect(write('Lorem ipsum.', 'Ant. Dolor.')).toBeNull();
  });
});

/** Lignes d'une légende dans une colonne, en dp, à la taille de texte ordinaire. */
function countLines(legend: string | null, width: number): number {
  const text = protectFrenchSpacing(legend ?? '');
  const run = { text, face: 'regular', letterSpacingEm: LEGEND_TRACKING_EM } as const;
  return breakHead(
    [run],
    Array.from({ length: 6 }, () => width),
    TYPE.small.size,
    FACES,
  ).length;
}

test('une ligne sur un téléphone de 411 dp, deux au plus sur un petit', () => {
  const [large, small] = [327, 250];
  expect(countLines(write(...EVERY_DAY), large)).toBe(1);
  expect(countLines(write(...EVERY_DAY), small)).toBe(2);
  expect(countLines(write(...EVERY_DAY, 'D. Lorem.'), small)).toBe(2);
  expect(countLines(PASSION_VOICES_TEXT, small)).toBe(2);
});
