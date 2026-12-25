// Tête d'une heure : aucun mot coupé, à toutes les tailles de texte et sur les petits écrans.
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { describeScreenShape } from '../../../src/layout/screen-shape.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { FACES } from '../../../src/prayer-text/font-metrics.generated.ts';
import { measureText } from '../../../src/prayer-text/line-breaker.ts';
import { describeReadingColumn } from '../../../src/reading/reading-column.ts';
import {
  countHourColumns,
  HOUR_NAME_TYPE,
  NOW_OVERHANG,
  NOW_WORD,
} from '../../../src/screens/office/hour-sizes.ts';
import { nameHour } from '../../../src/screens/office/hours.ts';
import { resolveTypeSize } from '../../../src/theme/typography.ts';
import { measureTitleWord, resolvePageTitle } from '../../../src/ui/title-size.ts';

const SCREENS = [320, 340, 360, 393, 412, 700].flatMap((width) =>
  [1, 1.15, 1.3, 1.5, 2].map((fontScale) => ({ width, height: 800, fontScale })),
);
const DENSITY = 2.625;
const describeScreen = (screen: (typeof SCREENS)[number]) => {
  const shape = describeScreenShape(screen, DEFAULT_SETTINGS.prayerSize);
  return { shape, columnWidth: describeReadingColumn(shape, DEFAULT_SETTINGS).columnWidth };
};

describe('countHourColumns', () => {
  test('chaque nom tient dans sa case ; « maintenant », avec son débord', () => {
    for (const screen of SCREENS) {
      const { shape, columnWidth } = describeScreen(screen);
      const cell = columnWidth / countHourColumns(shape, columnWidth, DENSITY);
      const { fontSize } = resolveTypeSize(HOUR_NAME_TYPE, shape.fontScale, shape.width);
      const widths = OFFICE_HOURS.map(
        (hour) => measureText(nameHour(hour), { text: '', face: 'semiBold' }, FACES) * fontSize,
      );
      expect(Math.max(...widths), JSON.stringify(screen)).toBeLessThanOrEqual(cell);
      const now = measureText(NOW_WORD, { text: '', face: 'italic' }, FACES) * fontSize;
      expect(now, JSON.stringify(screen)).toBeLessThanOrEqual(cell + 2 * NOW_OVERHANG);
    }
  });

  test('quatre colonnes sur un téléphone courant, deux en gros texte', () => {
    const count = (width: number, fontScale: number) => {
      const { shape, columnWidth } = describeScreen({ width, height: 800, fontScale });
      return countHourColumns(shape, columnWidth, DENSITY);
    };
    expect([360, 393, 412].map((width) => count(width, 1))).toEqual([4, 4, 4]);
    expect([360, 393, 412].map((width) => count(width, 1.5))).toEqual([2, 2, 2]);
    expect(count(320, 2)).toBe(1);
  });
});

test('le titre de chaque heure tient sur une ligne de la page', () => {
  for (const screen of SCREENS) {
    const { shape, columnWidth } = describeScreen(screen);
    for (const title of OFFICE_HOURS.map(nameHour)) {
      const { fontSize } = resolvePageTitle(shape, { title, columnWidth, density: DENSITY });
      expect(measureTitleWord(title, 'part') * fontSize, title).toBeLessThanOrEqual(columnWidth);
    }
  }
});
