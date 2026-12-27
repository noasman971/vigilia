/**
 * Place d'une lettrine : haut des capitales de la première ligne, base de la dernière. Tout se calcule en
 * pixels entiers, comme le fait Android, puis revient en dp.
 */
import { CAPITAL_BOXES, FONT_HEIGHTS, type FontHeights } from './font-metrics.generated.ts';
import { LETTER_HEIGHTS } from './letter-faces.ts';
import type { PrayerMetrics } from './prayer-size.ts';

/** Blanc à droite de la lettrine, en corps du texte. */
const CAP_GAP = 0.3;
/** Au-delà, la lettre descend sous sa ligne de base (J, Q) : elle toucherait la ligne d'après. */
const DEEPEST_CURVE = 0.1;

/**
 * Rapprochement de la première ligne, en corps du texte : elle rentre sous le trait oblique d'un A, sur le
 * pied d'un L.
 */
const FIRST_LINE_SHIFTS: Readonly<Record<string, { tall: number; low: number }>> = {
  A: { tall: 1.05, low: 0.6 },
  Á: { tall: 1.05, low: 0.6 },
  L: { tall: 0.75, low: 0.4 },
};
/** Texte agrandi : la lettrine n'a que deux lignes, et peu de place. */
const LARGE_SCALE_SHIFT = 0.3;

/** Mesures dont dépend une lettrine. */
export type DropCapMetrics = Pick<PrayerMetrics, 'size' | 'lineHeight' | 'width' | 'density' | 'scale'> &
  Partial<Pick<PrayerMetrics, 'letter'>>;

/** Place d'une lettrine dans son paragraphe, en dp. */
export type DropCapGeometry = {
  readonly capSize: number;
  readonly capLeft: number;
  readonly capTop: number;
  /** Abscisse et largeur de chaque ligne de tête. */
  readonly headLines: readonly { readonly x: number; readonly width: number }[];
};

/** Base de la première ligne depuis le haut du texte, en pixels (`CustomLineHeightSpan.kt`). */
export function computeBaseline(size: number, lineHeight: number, heights: FontHeights): number {
  const ascent = Math.round(heights.ascent * size);
  const descent = Math.round(heights.descent * size);
  return ascent + Math.ceil((lineHeight - (ascent + descent)) / 2);
}

/**
 * Décalage d'un signe pendu dans la marge pour que sa base soit celle de la première ligne, en dp.
 * @param sizeRatio Corps du signe, en part de celui du texte. Son interligne est celui du texte.
 */
export function measureHangingSignTop(
  sizeRatio: number,
  { size, lineHeight, density, letter = 'garamond' }: Omit<DropCapMetrics, 'width' | 'scale'>,
): number {
  const linePixels = Math.round(lineHeight * density);
  const measure = (ratio: number) =>
    computeBaseline(Math.round(size * ratio * density), linePixels, LETTER_HEIGHTS[letter]);
  return (measure(1) - measure(sizeRatio)) / density;
}

function selectFirstLineShift(letter: string, lines: number, scale: DropCapMetrics['scale']): number {
  const shift = FIRST_LINE_SHIFTS[letter];
  if (shift === undefined) return 0;
  if (scale !== 'normal') return LARGE_SCALE_SHIFT;
  return lines > 2 ? shift.tall : shift.low;
}

/**
 * Place d'une lettrine.
 * @param capital Capitale de `CAPITAL_BOXES`.
 * @param lines Nombre de lignes qu'elle couvre.
 * @param metrics Mesures du texte.
 * @returns La place, ou `null` si la police n'a pas cette capitale.
 */
export function computeDropCapGeometry(
  capital: string,
  lines: number,
  metrics: DropCapMetrics,
): DropCapGeometry | null {
  const box = CAPITAL_BOXES[capital];
  if (box === undefined) return null;
  const { density, letter = 'garamond' } = metrics;
  const heights = LETTER_HEIGHTS[letter];
  const size = Math.round(metrics.size * density);
  const lineHeight = Math.round(metrics.lineHeight * density);
  const height = (lines - 1) * lineHeight + heights.capHeight * size;
  const depth = -box.yMin / 1000 > DEEPEST_CURVE ? -box.yMin / 1000 : 0;
  const capSize = height / (FONT_HEIGHTS.title.capHeight + depth);
  const lastBaseline = (lines - 1) * lineHeight + computeBaseline(size, lineHeight, heights);
  const capTop = Math.round(lastBaseline - depth * capSize) - Math.round(FONT_HEIGHTS.title.ascent * capSize);
  const capWidth = ((box.xMax - box.xMin) / 1000) * capSize + CAP_GAP * size;
  const x = Math.ceil(capWidth) / density;
  const shift = selectFirstLineShift(capital, lines, metrics.scale) * metrics.size;
  return {
    capSize: capSize / density,
    capLeft: ((-box.xMin / 1000) * capSize) / density,
    capTop: capTop / density,
    headLines: Array.from({ length: lines }, (_line, index) => {
      const start = index === 0 ? x - shift : x;
      return { x: start, width: metrics.width - start };
    }),
  };
}
