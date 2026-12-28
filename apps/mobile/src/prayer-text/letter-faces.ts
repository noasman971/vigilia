/** Police de chaque morceau selon la lettre choisie, et ses mesures. Pur. */
import type { AppSettings } from '../preferences/settings.ts';
import { FONT, type FontFamily } from '../theme/typography.ts';
import {
  FACES,
  FONT_HEIGHTS,
  LETTER_FACES,
  type FaceName,
  type FontHeights,
} from './font-metrics.generated.ts';
import type { FaceMetrics } from './line-breaker.ts';

export type Letter = AppSettings['letter'];

type Faces<Value> = Readonly<Record<FaceName, Value>>;

const GARAMOND: Faces<FontFamily> = {
  regular: FONT.text,
  italic: FONT.textItalic,
  medium: FONT.textMedium,
  semiBold: FONT.textSemiBold,
  smallCaps: FONT.text,
  signs: FONT.signs,
};

/** Fichier de police de chaque morceau, celui que `font-metrics.generated.ts` a mesuré. */
export const LETTER_FAMILIES: Readonly<Record<Letter, Faces<FontFamily>>> = {
  garamond: GARAMOND,
  cormorant: { ...GARAMOND, regular: FONT.display, italic: FONT.cormorantItalic },
  simple: { ...GARAMOND, regular: FONT.simple, italic: FONT.simpleItalic },
};

/** Chasses de chaque morceau. */
export const LETTER_METRICS: Readonly<Record<Letter, Faces<FaceMetrics>>> = {
  garamond: FACES,
  cormorant: { ...FACES, ...LETTER_FACES.cormorant },
  simple: { ...FACES, ...LETTER_FACES.simple },
};

/** Hauteurs du texte. */
export const LETTER_HEIGHTS: Readonly<Record<Letter, FontHeights>> = {
  garamond: FONT_HEIGHTS.text,
  cormorant: FONT_HEIGHTS.cormorant,
  simple: FONT_HEIGHTS.simple,
};
