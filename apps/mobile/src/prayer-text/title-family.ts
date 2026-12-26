import { FONT, type FontFamily } from '../theme/typography.ts';

/** Police d'un titre latin. Noto Sans n'a pas les signes ℣ ni ℟ des livres : EB Garamond les dessine. */
export const selectTitleFamily = (title: string, family: FontFamily = FONT.titleSemiBold): FontFamily =>
  /[℣℟]/u.test(title) ? FONT.textMedium : family;
