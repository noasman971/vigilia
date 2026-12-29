// Tête d'une heure : aucun mot coupé, à toutes les tailles de texte et sur les petits écrans.
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { describeScreenShape } from '../../../src/layout/screen-shape.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { describeReadingColumn } from '../../../src/reading/reading-column.ts';
import {
  computeCellWidth,
  countHourColumns,
  HOUR_NAME_TYPE,
  NOW_TYPE,
  NOW_WORD,
} from '../../../src/screens/office/hour-sizes.ts';
import { nameHour, nameHourInLatin } from '../../../src/screens/office/hours.ts';
import { SPACE, TARGET } from '../../../src/theme/tokens.ts';
import { resolveTypeSize } from '../../../src/theme/typography.ts';
import { measureTitleWord, resolvePageTitle } from '../../../src/ui/title-size.ts';

const SCREENS = [320, 340, 360, 393, 412, 700].flatMap((width) =>
  [1, 1.15, 1.3, 1.5, 2].map((fontScale) => ({ width, height: 800, fontScale })),
);
const DENSITY = 2.625;
/** Marge de la page (`PAGE_MARGIN`, `src/ui/page.tsx`), qu'un test sans React Native ne peut pas lire. */
const PAGE_MARGIN = SPACE[4];

/** La grille sort de la colonne du texte sur un téléphone, comme dans `hour-heading-view.tsx`. */
const describeScreen = (screen: (typeof SCREENS)[number]) => {
  const shape = describeScreenShape(screen, DEFAULT_SETTINGS.prayerSize);
  const { columnWidth } = describeReadingColumn(shape, DEFAULT_SETTINGS);
  return { shape, columnWidth, gridWidth: shape.isWide ? columnWidth : shape.width - 2 * PAGE_MARGIN };
};

describe('countHourColumns', () => {
  test('chaque nom et « maintenant » tiennent dans leur case, sans se couper', () => {
    for (const screen of SCREENS) {
      const { shape, gridWidth } = describeScreen(screen);
      const count = countHourColumns(shape, gridWidth, DENSITY);
      const cell = computeCellWidth(gridWidth, count);
      const measure = (word: string, type: typeof HOUR_NAME_TYPE | typeof NOW_TYPE) =>
        measureTitleWord(word, 'part') * resolveTypeSize(type, shape.fontScale, shape.width).fontSize;
      const widths = [
        ...OFFICE_HOURS.map((hour) => measure(nameHour(hour), HOUR_NAME_TYPE)),
        measure(NOW_WORD, NOW_TYPE),
      ];
      expect(Math.min(...widths)).toBeGreaterThan(0);
      expect(Math.max(...widths), JSON.stringify(screen)).toBeLessThanOrEqual(cell);
      // Les cases d'une rangée et leurs blancs tiennent dans la grille.
      expect(cell * count + SPACE[2] * (count - 1)).toBeCloseTo(gridWidth);
    }
  });

  test('quatre colonnes sur un téléphone courant, deux en gros texte, une si un mot n’y tient plus', () => {
    const count = (width: number, fontScale: number) => {
      const { shape, gridWidth } = describeScreen({ width, height: 800, fontScale });
      return countHourColumns(shape, gridWidth, DENSITY);
    };
    expect([360, 393, 412].map((width) => count(width, 1))).toEqual([4, 4, 4]);
    expect([360, 393, 412].map((width) => count(width, 1.5))).toEqual([2, 2, 2]);
    // La grille va d'une marge de l'écran à l'autre : le plus petit téléphone, à 200 %, en garde deux.
    expect(count(320, 2)).toBe(2);
    const { shape } = describeScreen({ width: 320, height: 800, fontScale: 2 });
    expect(countHourColumns(shape, 220, DENSITY)).toBe(1);
  });
});

test('aucun mot du titre latin d’une heure ne se coupe, à côté de son cœur', () => {
  for (const screen of SCREENS) {
    const { shape, columnWidth } = describeScreen(screen);
    const room = columnWidth - TARGET.normal;
    for (const title of OFFICE_HOURS.map(nameHourInLatin)) {
      const { fontSize } = resolvePageTitle(shape, { title, columnWidth: room, density: DENSITY });
      const widest = Math.max(...title.split(' ').map((word) => measureTitleWord(word, 'part')));
      expect(widest * fontSize, `${title}, ${JSON.stringify(screen)}`).toBeLessThanOrEqual(room);
    }
  }
});
