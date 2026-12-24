import { FONT, type FontFamily } from '../theme/typography.ts';

/**
 * Police d'un titre latin. Cormorant place mal un accent qui est un caractère à part (« cœ́li ») et n'a pas
 * ℣ ni ℟ : EB Garamond les dessine.
 */
export const selectTitleFamily = (title: string, family: FontFamily = FONT.titleSemiBold): FontFamily =>
  /[\p{M}℣℟]/u.test(title) ? FONT.textMedium : family;
