import { useAppTheme } from '../theme/app-theme';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';

/** Corps de « Aa », en dp à 100 % : la hauteur d'une icône. */
const AA_SIZE = 23;

/** « Aa », le signe des réglages de lecture. Un dessin plus qu'un mot : le bouton qui le porte a son nom. */
export function AaMark() {
  const { shape } = useAppTheme();
  const size = AA_SIZE * shape.fontScale;
  return (
    <AppText type="ui" family={FONT.titleSemiBold} style={{ fontSize: size, lineHeight: size }}>
      Aa
    </AppText>
  );
}
