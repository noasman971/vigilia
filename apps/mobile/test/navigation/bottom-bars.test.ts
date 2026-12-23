import { describe, expect, it } from 'vitest';
import { describeScreenShape } from '../../src/layout/screen-shape.ts';
import { describeRimLayout } from '../../src/navigation/rim-layout.ts';
import { arrangeTabs, hasRoomForIcon, TABS, type TabCell } from '../../src/navigation/tabs.ts';
import { TARGET } from '../../src/theme/tokens.ts';

const names = (rows: readonly (readonly TabCell[])[]) => rows.map((row) => row.map((cell) => cell.tab.label));

describe('arrangeTabs', () => {
  it('suit les parcours : Aujourd’hui, Messe, Office, Prières', () => {
    expect(names(arrangeTabs('right', false))).toEqual([['Aujourd’hui', 'Messe', 'Office', 'Prières']]);
  });

  it('se retourne en main gauche', () => {
    expect(names(arrangeTabs('left', false))).toEqual([['Prières', 'Office', 'Messe', 'Aujourd’hui']]);
  });

  it('passe sur deux rangées, chacune en miroir en main gauche', () => {
    expect(names(arrangeTabs('right', true))).toEqual([
      ['Aujourd’hui', 'Messe'],
      ['Office', 'Prières'],
    ]);
    expect(names(arrangeTabs('left', true))).toEqual([
      ['Messe', 'Aujourd’hui'],
      ['Prières', 'Office'],
    ]);
  });

  it('garde les quatre onglets, une fois chacun, dans tous les cas', () => {
    for (const hand of ['left', 'right'] as const) {
      for (const isTwoRows of [true, false]) {
        const shown = arrangeTabs(hand, isTwoRows).flatMap((row) => row.map((cell) => cell.tab.name));
        expect(shown.toSorted()).toEqual(TABS.map((tab) => tab.name).toSorted());
      }
    }
  });

  it('aligne les colonnes des deux rangées', () => {
    for (const hand of ['left', 'right'] as const) {
      const [first, second] = arrangeTabs(hand, true);
      expect(first?.map((cell) => cell.share)).toEqual(second?.map((cell) => cell.share));
    }
  });
});

const shapeOf = (width: number, height: number, fontScale = 1) =>
  describeScreenShape({ width, height, fontScale }, 20);

describe('l’icône d’un onglet à côté de son nom', () => {
  const tabsWithIcon = (width: number, fontScale: number) =>
    arrangeTabs('right', true).flatMap((row) =>
      row
        .filter((cell) => hasRoomForIcon(cell, row, shapeOf(width, 800, fontScale)))
        .map(({ tab }) => tab.name),
    );

  it('s’efface quand le nom ne tiendrait plus entier', () => {
    expect(tabsWithIcon(320, 2)).toEqual(['mass', 'office']);
  });

  it('reste dès que la place le permet', () => {
    expect(tabsWithIcon(360, 2)).toEqual(TABS.map(({ name }) => name));
    expect(tabsWithIcon(320, 1.3)).toEqual(TABS.map(({ name }) => name));
  });
});

describe('describeRimLayout', () => {
  const layoutOf = (width: number, height: number, fontScale = 1) =>
    describeRimLayout(shapeOf(width, height, fontScale));

  it('empile deux barres sur un téléphone droit, le nom du lieu sur deux lignes au plus', () => {
    const { readingRow, ...bars } = layoutOf(390, 844);
    expect(bars).toEqual({
      ...{ isOneLine: false, tabsWidth: 0, hasTwoTabRows: false, hasIconsBeside: false },
      ...{ tabRowHeight: 60, tabRimHeight: 61, readingRimHeight: expect.closeTo(129) },
    });
    expect(readingRow).toMatchObject({ height: expect.closeTo(68), hasIcon: true, nameLines: 2 });
  });

  it('passe sur deux rangées de 48 dp à 200 %, et ne dit plus que « Parties »', () => {
    const { readingRow, ...bars } = layoutOf(360, 800, 2);
    expect(bars).toMatchObject({
      hasTwoTabRows: true,
      hasIconsBeside: true,
      tabRowHeight: 48,
      tabRimHeight: 97,
    });
    expect(readingRow).toMatchObject({ height: 49, nameLines: 0 });
  });

  it('ôte l’icône de « Parties » avant de couper un nom', () => {
    expect(layoutOf(360, 800).readingRow).toMatchObject({ hasIcon: true, nameLines: 2 });
    expect(layoutOf(320, 568).readingRow).toMatchObject({ hasIcon: false, nameLines: 2 });
  });

  it.each([
    [800, 360, 400],
    [844, 390, 422],
    [915, 412, 457],
  ])('téléphone couché de %d × %d : les deux barres se partagent une ligne', (width, height, tabsWidth) => {
    const layout = layoutOf(width, height);
    expect(layout).toMatchObject({ isOneLine: true, tabsWidth, hasTwoTabRows: false });
    expect(layout.readingRimHeight).toBe(Math.max(layout.tabRimHeight, layout.readingRow.height));
    expect(layout.readingRimHeight / height).toBeLessThan(0.2);
  });

  it.each([
    [800, 360],
    [844, 390],
    [915, 412],
  ])('téléphone couché de %d × %d à 200 %% : deux lignes, sous 40 %% de l’écran', (width, height) => {
    const layout = layoutOf(width, height, 2);
    expect(layout).toMatchObject({
      isOneLine: false,
      tabsWidth: 0,
      hasTwoTabRows: false,
      hasIconsBeside: true,
    });
    expect(layout.readingRow.nameLines).toBeGreaterThan(0);
    expect(layout.readingRimHeight / height).toBeLessThan(0.4);
  });

  it.each([
    [1280, 800],
    [800, 1280],
  ])('tablette de %d × %d : deux barres, le nom au droit du texte', (width, height) => {
    const layout = layoutOf(width, height);
    expect(layout).toMatchObject({ isOneLine: false, readingRimHeight: 122 });
    expect(layout.readingRow).toMatchObject({ start: 124, nameLines: 1 });
  });

  it('ne donne jamais une zone tactile sous le minimum, ni moins que son texte', () => {
    const windows = [320, 360, 390, 412, 820].map((width) => [width, 844] as const);
    for (const [width, height] of [...windows, [800, 360], [844, 390], [915, 412]] as const) {
      for (const fontScale of [1, 1.15, 1.3, 1.45, 2, 3]) {
        const { tabRowHeight, readingRow, hasIconsBeside } = layoutOf(width, height, fontScale);
        const scale = Math.min(fontScale, 2);
        const names = readingRow.labelLineHeight + readingRow.nameLines * readingRow.nameLineHeight;
        expect(readingRow.height).toBeGreaterThan(names);
        expect(Math.min(tabRowHeight, readingRow.height, readingRow.arrowWidth)).toBeGreaterThanOrEqual(
          TARGET.minimum,
        );
        expect(tabRowHeight).toBeGreaterThan(16 * 1.25 * scale + (hasIconsBeside ? 0 : 24 * scale));
      }
    }
  });
});
