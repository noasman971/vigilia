/** Couleurs de surlignage, prises aux thèmes de l'app : pastels de nuit partout, tons de cierge dans « Église ». */
import type { PrayerRun } from '../../prayer-text/runs.ts';
import { COLORS, type ThemeName } from '../../theme/tokens.ts';
import type { HighlightColor } from './bible-notes.ts';

/** « Surligner en or ». */
export const HIGHLIGHT_NAMES: Readonly<Record<HighlightColor, string>> = {
  gold: 'or',
  azure: 'azur',
  green: 'vert',
  rose: 'rose',
  purple: 'pourpre',
};

const { light, dark, church } = COLORS;

const PASTELS: Readonly<Record<HighlightColor, string>> = {
  gold: light.whiteGlow,
  azure: dark.focus,
  green: dark.liturgical.green,
  rose: dark.liturgical.rose,
  purple: dark.liturgical.violet,
};

/** Aucun bleu dans « Église » : l'azur y est un brun. */
const CANDLE: Readonly<Record<HighlightColor, string>> = {
  gold: church.whiteGlow,
  azure: church.contour,
  green: church.liturgical.green,
  rose: church.liturgical.rose,
  purple: church.liturgical.violet,
};

/** Force du surlignage sous le texte, en fin de « #rrggbb » : 45 % le jour, 30 % en sombre, 25 % dans « Église », où l'or pâlirait le texte. */
const WASH: Readonly<Record<ThemeName, string>> = { light: '73', dark: '4d', church: '40' };

/** Couleur pleine d'un surlignage : pastille, trait au bord d'un verset gardé. */
export const describeHighlight = (color: HighlightColor, theme: ThemeName): string =>
  (theme === 'church' ? CANDLE : PASTELS)[color];

/** La même, sous le texte. */
export const describeWash = (color: HighlightColor, theme: ThemeName): string =>
  describeHighlight(color, theme) + WASH[theme];

/** Encre lisible sur un surlignage : l'encre secondaire n'y tient jamais, le rouge des numéros seulement de jour. */
export const pickInkOnWash = (tone: PrayerRun['tone'], theme: ThemeName): PrayerRun['tone'] =>
  tone === 'inkSoft' || (tone === 'rubric' && theme !== 'light') ? 'ink' : tone;
