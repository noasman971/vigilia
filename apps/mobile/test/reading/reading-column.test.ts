import { describe, expect, it } from 'vitest';
import { describeScreenShape } from '../../src/layout/screen-shape.ts';
import { FACES } from '../../src/prayer-text/font-metrics.generated.ts';
import { measureRuns } from '../../src/prayer-text/line-breaker.ts';
import { computePrayerMetrics } from '../../src/prayer-text/prayer-size.ts';
import { selectHangingSignStyle } from '../../src/prayer-text/runs.ts';
import { PRAYER_SIZES } from '../../src/preferences/settings.ts';
import { describeReadingColumn, widenColumn } from '../../src/reading/reading-column.ts';

const describeColumn = (
  width: number,
  { prayerSize = 20, hand = 'right', language = 'latin', fontScale = 1 }: Partial<Options> = {},
) =>
  describeReadingColumn(describeScreenShape({ width, height: 844, fontScale }, prayerSize), {
    prayerSize,
    hand,
    language,
  });

type Options = {
  prayerSize: 20 | 28 | 40;
  hand: 'left' | 'right';
  language: 'latin' | 'both';
  fontScale: number;
};

describe('la colonne de lecture', () => {
  it('suit la maquette sur un téléphone courant', () => {
    expect(describeColumn(390)).toEqual({
      paddingLeft: 60,
      paddingRight: 24,
      columnWidth: 306,
      marginIn: 60,
      threadX: 13,
      haloRadius: 114,
      lampSize: 12,
      nearbyInk: { rubric: expect.closeTo(10.8), inkSoft: 47 },
    });
  });

  it('de la main gauche, passe le fil à droite et garde la largeur du texte', () => {
    expect(describeColumn(390, { hand: 'left' })).toMatchObject({
      paddingLeft: 46,
      paddingRight: 38,
      columnWidth: 306,
      threadX: 377,
      nearbyInk: { rubric: 25, inkSoft: 25 },
    });
  });

  it('réduit les marges quand les signes passent dans la ligne', () => {
    expect(describeColumn(390, { prayerSize: 28 })).toMatchObject({ paddingLeft: 30, paddingRight: 20 });
    expect(describeColumn(390, { prayerSize: 40 })).toMatchObject({ threadX: 9, haloRadius: 96 });
    expect(describeColumn(390, { prayerSize: 40, hand: 'left' })).toMatchObject({
      paddingLeft: 20,
      paddingRight: 30,
      threadX: 381,
    });
  });

  it('serre les marges sous 375 dp', () => {
    expect(describeColumn(360)).toMatchObject({ paddingLeft: 52, paddingRight: 18, columnWidth: 290 });
  });

  it('ne croit jamais un signe rouge plus loin de la lampe que sa largeur ne le met', () => {
    const signs = ['℣', '℟', 'S.', 'M.', 'D.', 'Ps.', 'Ant.'];
    const widest = Math.max(
      ...signs.map((sign) => measureRuns([{ ...selectHangingSignStyle(sign), text: sign }], FACES)),
    );
    for (const width of [320, 360, 390, 430, 768, 1024]) {
      for (const fontScale of [1, 1.15, 1.5, 2]) {
        for (const prayerSize of PRAYER_SIZES) {
          const shape = describeScreenShape({ width, height: 2 * width, fontScale }, prayerSize);
          const column = describeReadingColumn(shape, { hand: 'right', language: 'latin', prayerSize });
          const { size, signGap, hasMarginSigns } = computePrayerMetrics({
            ...{ shape, columnWidth: column.columnWidth, marginIn: column.marginIn },
            ...{ settings: { prayerSize, leading: 'normal' }, density: 160, roundsSizesUp: false },
          });
          if (!hasMarginSigns) continue;
          const distance = column.paddingLeft - signGap - widest * size - column.threadX;
          expect(column.nearbyInk.rubric).toBeLessThanOrEqual(Math.max(0, distance) + 0.01);
        }
      }
    }
  });

  it('centre sur tablette une ligne de 30 lettres au plus, sauf deux langues côte à côte', () => {
    const column = describeColumn(1024);
    expect(column.columnWidth).toBeCloseTo(690);
    expect(column.paddingLeft + column.columnWidth + column.paddingRight).toBeCloseTo(1024);
    expect(column.paddingLeft - 104).toBeCloseTo(column.paddingRight - 88);
    expect(describeColumn(1024, { language: 'both' })).toMatchObject({ paddingLeft: 88, columnWidth: 872 });
  });

  it.each([
    [800, 360, 108, 600],
    [844, 390, 130, 600],
    [915, 412, 165.5, 600],
  ])(
    'téléphone couché de %d × %d : marges de tablette, une seule colonne',
    (width, height, paddingLeft, columnWidth) => {
      const shape = describeScreenShape({ width, height, fontScale: 1 }, 20);
      for (const language of ['latin', 'both'] as const) {
        const column = describeReadingColumn(shape, { hand: 'right', language, prayerSize: 20 });
        expect(column).toMatchObject({
          paddingLeft,
          columnWidth,
          threadX: 40,
          haloRadius: 220,
          lampSize: 16,
        });
        expect(column.paddingLeft + column.columnWidth + column.paddingRight).toBeCloseTo(width);
      }
    },
  );

  it('couché, écarte le texte et le fil de l’encoche, sans changer la largeur du texte', () => {
    const column = describeColumn(390, { hand: 'left' });
    expect(widenColumn(column, { left: 47, right: 30 })).toEqual({
      ...column,
      paddingLeft: column.paddingLeft + 47,
      paddingRight: column.paddingRight + 30,
      threadX: column.threadX + 47,
    });
  });
});
