import { UNVERIFIED_YEAR_TEXT } from '../liturgy/day-view';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';

/** Phrases de `docs/parcours-utilisateur.md`, « États ». */
export const MASS_FAILED_TEXT = 'Nous n’avons pas pu préparer cette messe.';

type YearNoticeProps = {
  readonly isVerified: boolean;
  /** Page de titre : phrase au milieu, en graisse de texte. */
  readonly isCentered?: boolean;
};

/** Avertit hors des années comparées à Divinum Officium. */
export function YearNotice({ isVerified, isCentered = false }: YearNoticeProps) {
  if (isVerified) return null;
  return (
    <AppText
      type="ui"
      tone="inkSoft"
      family={isCentered ? FONT.text : FONT.textMedium}
      style={isCentered && { textAlign: 'center' }}
    >
      {UNVERIFIED_YEAR_TEXT}
    </AppText>
  );
}
