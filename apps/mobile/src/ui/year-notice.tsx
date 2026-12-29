import { UNVERIFIED_YEAR_TEXT } from '../liturgy/day-view';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';

/** Phrases de `docs/parcours-utilisateur.md`, « États ». */
export const MASS_FAILED_TEXT = 'Nous n’avons pas pu préparer cette messe.';

/** Avertit hors des années comparées à Divinum Officium. */
export function YearNotice({ isVerified }: { readonly isVerified: boolean }) {
  if (isVerified) return null;
  return (
    <AppText type="ui" tone="inkSoft" family={FONT.textMedium}>
      {UNVERIFIED_YEAR_TEXT}
    </AppText>
  );
}
