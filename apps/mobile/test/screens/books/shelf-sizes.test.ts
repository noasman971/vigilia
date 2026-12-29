// Étagère des livres : aucun titre coupé au milieu d'un mot, à toutes les tailles de texte et sur les petits écrans.
import { describe, expect, test } from 'vitest';
import { describeScreenShape } from '../../../src/layout/screen-shape.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { BINDING, describeShelf, SHELF_GAP, SHELF_MARGIN } from '../../../src/screens/books/shelf-sizes.ts';
import { TYPE } from '../../../src/theme/typography.ts';
import { measureTitleWord } from '../../../src/ui/title-size.ts';

const TITLES = ['Missel', 'La Sainte Bible', 'Commentaire', 'La Chaîne d’or'];
const DENSITY = 3;
const SCREENS = [320, 360, 375, 393, 430, 820].flatMap((width) =>
  [1, 1.12, 1.24, 1.35, 1.6, 2].map((fontScale) => ({ width, height: 850, fontScale })),
);
const describeAt = (width: number, fontScale: number) =>
  describeShelf(
    describeScreenShape({ width, height: 850, fontScale }, DEFAULT_SETTINGS.prayerSize),
    TITLES,
    DENSITY,
  );

describe('describeShelf', () => {
  test('lettres normales : trois livres par rangée, au corps de la maquette', () => {
    for (const width of [390, 393, 430, 820]) {
      expect(describeAt(width, 1)).toMatchObject({ columns: 3, title: { fontSize: TYPE.tab.size } });
    }
  });

  test('lettres normales sur un petit téléphone : trois livres encore, et des titres à peine plus petits', () => {
    for (const [width, least] of [
      [375, 11.4],
      [360, 10.5],
    ] as const) {
      const { columns, title } = describeAt(width, 1);
      expect(columns, `${width} dp`).toBe(3);
      expect(title.fontSize, `${width} dp`).toBeGreaterThanOrEqual(least);
      expect(title.fontSize).toBeLessThan(TYPE.tab.size);
    }
    // Plus étroit, le titre serait trop petit pour se lire.
    expect(describeAt(320, 1)).toMatchObject({ columns: 2, title: { fontSize: TYPE.tab.size } });
  });

  test('grandes lettres sur un téléphone : deux livres par rangée', () => {
    for (const fontScale of [1.35, 1.6, 2]) expect(describeAt(393, fontScale).columns).toBe(2);
  });

  test('aucun mot coupé, et la rangée tient dans la page', () => {
    for (const { width, fontScale } of SCREENS) {
      const { columns, bookWidth, title } = describeAt(width, fontScale);
      const words = TITLES.flatMap((words) => words.split(' '));
      const widest = Math.max(...words.map((word) => measureTitleWord(word, 'part') * title.fontSize));
      expect(widest, `${width} dp, ${fontScale}`).toBeLessThanOrEqual(bookWidth - 2 * BINDING.side);
      expect(bookWidth * columns + SHELF_GAP * (columns - 1)).toBeLessThanOrEqual(width - 2 * SHELF_MARGIN);
    }
  });

  test('le titre, la croix et le sous-titre tiennent dans la hauteur du livre', () => {
    for (const { width, fontScale } of SCREENS) {
      const { bookWidth, title } = describeAt(width, fontScale);
      // Au plus serré : deux lignes de titre et deux de sous-titre.
      const lines =
        2 * title.lineHeight +
        TYPE.lead.size * TYPE.lead.leading * fontScale +
        2 * TYPE.tab.size * TYPE.tab.leading * fontScale;
      expect(lines, `${width} dp, ${fontScale}`).toBeLessThanOrEqual(
        bookWidth / BINDING.ratio - 2 * BINDING.end,
      );
    }
  });
});
