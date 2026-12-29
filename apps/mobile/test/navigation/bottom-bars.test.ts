import { describe, expect, it } from 'vitest';
import { describeScreenShape } from '../../src/layout/screen-shape.ts';
import {
  CHEVRON_GAP,
  CHEVRON_SIZE,
  fitsBeside,
  NAME_LEADING,
  READING_ROW_PADDING,
  READING_ROW_SIDE,
} from '../../src/navigation/reading-row-layout.ts';
import { describeRimLayout } from '../../src/navigation/rim-layout.ts';
import {
  arrangeTabs,
  describeTabIcon,
  hasRoomForIcon,
  HIDDEN_TABS,
  TABS,
  type TabCell,
} from '../../src/navigation/tabs.ts';
import { TARGET } from '../../src/theme/tokens.ts';
import { TYPE } from '../../src/theme/typography.ts';
import { measureTitleWord } from '../../src/ui/title-size.ts';

const names = (rows: readonly (readonly TabCell[])[]) => rows.map((row) => row.map((cell) => cell.tab.label));

const shapeOf = (width: number, height: number, fontScale = 1) =>
  describeScreenShape({ width, height, fontScale }, 20);

/** Largeur d'un nom en Noto Sans 600, la police de l'onglet choisi, d'après les chasses de la police. */
const measureName = (name: string) =>
  name.split(' ').reduce((total, word) => total + measureTitleWord(word, 'part'), 0) +
  0.26 * (name.split(' ').length - 1);

describe('arrangeTabs', () => {
  it('suit la maquette : Accueil, Bible, Découvrir, Messe, Moi', () => {
    expect(names(arrangeTabs('right', false))).toEqual([['Accueil', 'Bible', 'Découvrir', 'Messe', 'Moi']]);
  });

  it('se retourne en main gauche', () => {
    expect(names(arrangeTabs('left', false))).toEqual([['Moi', 'Messe', 'Découvrir', 'Bible', 'Accueil']]);
  });

  it('passe sur deux rangées, chacune en miroir en main gauche', () => {
    expect(names(arrangeTabs('right', true))).toEqual([
      ['Accueil', 'Bible', 'Moi'],
      ['Découvrir', 'Messe'],
    ]);
    expect(names(arrangeTabs('left', true))).toEqual([
      ['Moi', 'Bible', 'Accueil'],
      ['Messe', 'Découvrir'],
    ]);
  });

  it('garde les cinq onglets, une fois chacun, dans tous les cas', () => {
    for (const hand of ['left', 'right'] as const) {
      for (const isTwoRows of [true, false]) {
        const shown = arrangeTabs(hand, isTwoRows).flatMap((row) => row.map((cell) => cell.tab.name));
        expect(shown.toSorted()).toEqual(TABS.map((tab) => tab.name).toSorted());
      }
    }
  });

  it('range l’office et les prières sous un onglet de la barre', () => {
    expect(HIDDEN_TABS.map(({ path, parent }) => [path, parent])).toEqual([
      ['/office', 'discover'],
      ['/prieres', 'discover'],
    ]);
  });
});

describe('le nom d’un onglet', () => {
  it('ne compte jamais pour moins que sa largeur dans la police', () => {
    for (const { label, labelEm } of TABS) {
      expect(labelEm, label).toBeGreaterThanOrEqual(measureName(label));
      expect(labelEm, label).toBeLessThan(measureName(label) * 1.15);
    }
  });

  it('tient entier dans sa case, à chaque largeur et à chaque taille', () => {
    for (const width of [320, 360, 390, 412, 430, 800, 844]) {
      for (const fontScale of [1, 1.15, 1.3, 1.45, 1.6, 1.8, 2]) {
        const shape = shapeOf(width, width < 700 ? 844 : 390, fontScale);
        const { isOneLine, tabsWidth, hasTwoTabRows, hasIconsBeside } = describeRimLayout(shape);
        const rimWidth = isOneLine ? tabsWidth : width;
        for (const row of arrangeTabs('right', hasTwoTabRows)) {
          const shares = row.reduce((total, { share }) => total + share, 0);
          for (const cell of row) {
            const start = hasIconsBeside ? describeTabIcon(shape).start : 0;
            const nameWidth = measureName(cell.tab.label) * TYPE.tab.size * shape.fontScale;
            const place = `${cell.tab.label}, ${width} dp, ${fontScale}`;
            expect((rimWidth * cell.share) / shares - start, place).toBeGreaterThanOrEqual(nameWidth);
          }
        }
      }
    }
  });
});

describe('l’icône d’un onglet à côté de son nom', () => {
  const tabsWithIcon = (width: number, fontScale: number, hand: 'left' | 'right' = 'right') =>
    arrangeTabs(hand, true).flatMap((row) =>
      row
        .filter((cell) => hasRoomForIcon(cell, row, shapeOf(width, 800, fontScale)))
        .map(({ tab }) => tab.name),
    );

  it('s’efface quand le nom ne tiendrait plus entier', () => {
    expect(tabsWithIcon(320, 2)).toEqual(['discover', 'mass']);
  });

  it('reste aux cinq onglets à 411 dp et 200 %, des deux mains', () => {
    expect(tabsWithIcon(411, 2)).toEqual(['today', 'bible', 'me', 'discover', 'mass']);
    expect(tabsWithIcon(411, 2, 'left')).toEqual(['me', 'bible', 'today', 'mass', 'discover']);
  });

  it('reste aux cinq onglets dès 360 dp, à chaque taille qui demande deux rangées', () => {
    for (const width of [360, 390, 411, 430]) {
      for (const fontScale of [1.15, 1.3, 1.45, 1.6, 1.8, 2]) {
        if (!describeRimLayout(shapeOf(width, 844, fontScale)).hasTwoTabRows) continue;
        expect(tabsWithIcon(width, fontScale), `${width} dp, ${fontScale}`).toHaveLength(TABS.length);
      }
    }
  });

  it('reste dès que la place le permet', () => {
    expect(tabsWithIcon(320, 1.3)).toEqual(['today', 'bible', 'me', 'discover', 'mass']);
  });
});

describe('describeRimLayout', () => {
  const layoutOf = (width: number, height: number, fontScale = 1) =>
    describeRimLayout(shapeOf(width, height, fontScale));

  it('empile deux barres sur un téléphone droit, le lieu lu et ce qui suit entre les flèches', () => {
    const { readingRow, ...bars } = layoutOf(390, 844);
    expect(bars).toEqual({
      ...{ isOneLine: false, tabsWidth: 0, hasTwoTabRows: false, hasIconsBeside: false },
      ...{ tabRowHeight: 60, tabRimHeight: 61, readingRimHeight: 131 },
    });
    expect(readingRow).toMatchObject({ height: 50, gapAbove: 8, gapBelow: 12, hasChevron: true });
    expect(fitsBeside('Introït', 'puis Kyrie', readingRow)).toBe(true);
  });

  it('n’écrit ce qui suit que s’il tient entier après le nom', () => {
    const { readingRow } = layoutOf(411, 914);
    expect(fitsBeside('Début', 'puis Hymne', readingRow)).toBe(true);
    expect(fitsBeside('Prières au bas de l’autel', 'puis Introït', readingRow)).toBe(false);
    expect(fitsBeside('Introït', 'Debout, puis Kyrie', layoutOf(360, 800, 2).readingRow)).toBe(false);
  });

  it('passe sur deux rangées de 48 dp à 200 %, et garde le nom du lieu entier', () => {
    const { readingRow, ...bars } = layoutOf(360, 800, 2);
    expect(bars).toMatchObject({
      hasTwoTabRows: true,
      hasIconsBeside: true,
      tabRowHeight: 48,
      tabRimHeight: 97,
    });
    expect(readingRow).toMatchObject({ hasChevron: false });
  });

  it('serre les flèches, puis ôte le chevron, avant de rapetisser un nom', () => {
    const rowOf = (width: number, fontScale: number) => {
      const { arrowWidth, hasChevron, nameSize } = layoutOf(width, 844, fontScale).readingRow;
      return { arrowWidth, hasChevron, isFullSize: nameSize === TYPE.label.size * fontScale };
    };
    expect(rowOf(412, 1)).toEqual({ arrowWidth: 48, hasChevron: true, isFullSize: true });
    expect(rowOf(360, 1)).toEqual({ arrowWidth: 44, hasChevron: true, isFullSize: true });
    expect(rowOf(360, 1.5)).toEqual({ arrowWidth: 44, hasChevron: false, isFullSize: true });
    expect(rowOf(360, 2)).toEqual({ arrowWidth: 44, hasChevron: false, isFullSize: false });
  });

  it.each([
    [800, 360, 400],
    [844, 390, 422],
    [915, 412, 457],
  ])('téléphone couché de %d × %d : les deux barres se partagent une ligne', (width, height, tabsWidth) => {
    const layout = layoutOf(width, height);
    expect(layout).toMatchObject({ isOneLine: true, tabsWidth, hasTwoTabRows: false });
    const { gapBelow, height: rowHeight, gapAbove, width: pillWidth } = layout.readingRow;
    expect(layout.readingRimHeight).toBe(Math.max(layout.tabRimHeight, gapBelow + rowHeight + gapAbove));
    expect(pillWidth + 2 * READING_ROW_SIDE).toBeLessThanOrEqual(width - tabsWidth);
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
    expect(layout.readingRow.nameSize).toBe(TYPE.label.size * 2);
    expect(layout.readingRimHeight / height).toBeLessThan(0.4);
  });

  it.each([
    [1280, 800],
    [800, 1280],
  ])('tablette de %d × %d : deux barres, une pastille qui ne s’étale pas', (width, height) => {
    const layout = layoutOf(width, height);
    expect(layout).toMatchObject({ isOneLine: false, readingRimHeight: 131 });
    expect(layout.readingRow).toMatchObject({ width: 600, arrowWidth: 48, hasChevron: true });
  });

  it('ne donne jamais une zone tactile sous le minimum, ni moins que son texte', () => {
    const windows = [320, 360, 390, 412, 820].map((width) => [width, 844] as const);
    for (const [width, height] of [...windows, [800, 360], [844, 390], [915, 412]] as const) {
      for (const fontScale of [1, 1.15, 1.3, 1.45, 2, 3]) {
        const { tabRowHeight, readingRow, hasIconsBeside } = layoutOf(width, height, fontScale);
        const { arrowWidth, aaWidth, nameRoom, nameSize, nextSize } = readingRow;
        const scale = Math.min(fontScale, 2);
        const place = `${width} × ${height}, ${fontScale}`;
        // Un nom sur deux lignes, ou un nom et « puis Kyrie » : la pastille tient les deux.
        expect(readingRow.height, place).toBeGreaterThan(2 * nameSize * NAME_LEADING);
        expect(Math.min(tabRowHeight, readingRow.height, arrowWidth, aaWidth), place).toBeGreaterThanOrEqual(
          TARGET.minimum,
        );
        expect(tabRowHeight, place).toBeGreaterThan(12 * 1.25 * scale + (hasIconsBeside ? 0 : 24 * scale));
        // Le plus long mot d'un nom de partie tient entier, et rien ne se recouvre dans la pastille.
        expect(measureName('Postcommunion') * nameSize, place).toBeLessThan(nameRoom);
        const chevron = readingRow.hasChevron ? CHEVRON_SIZE * scale + CHEVRON_GAP : 0;
        expect(2 * READING_ROW_PADDING + 2 * arrowWidth + aaWidth + nameRoom + chevron, place).toBeCloseTo(
          readingRow.width,
        );
        // Lisible : jamais plus petit que les mêmes mots au réglage de départ.
        expect(nameSize, place).toBeGreaterThanOrEqual(TYPE.label.size);
        expect(nextSize, place).toBeGreaterThanOrEqual(TYPE.tab.size);
      }
    }
  });
});
