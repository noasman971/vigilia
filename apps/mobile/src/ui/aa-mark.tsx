import { StyleSheet } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';

/** Corps de « Aa », en dp à 100 % : la hauteur d'une icône. Sa largeur est notée dans `reading-row-layout.ts`. */
const AA_SIZE = 23;
const LEADING = 1.1;
/** Case un peu plus large que les deux lettres : Android 15 couperait la seconde (`AppText`). */
const ROOM_EM = 1.3;

/** « Aa », le signe des réglages de lecture. Un dessin plus qu'un mot : le bouton qui le porte a son nom. */
export function AaMark({ color }: { readonly color?: string }) {
  const { colors, shape } = useAppTheme();
  const size = AA_SIZE * shape.fontScale;
  const ink = color ?? colors.ink;
  return (
    <AppText
      type="ui"
      family={FONT.capital}
      style={[
        styles.mark,
        { fontSize: size, lineHeight: size * LEADING, minWidth: size * ROOM_EM, color: ink },
      ]}
    >
      Aa
    </AppText>
  );
}

const styles = StyleSheet.create({ mark: { textAlign: 'center' } });
