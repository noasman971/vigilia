import { StyleSheet, View } from 'react-native';
import { useReadingColumn } from '../../reading/use-reading-column';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, STROKE } from '../../theme/tokens';

const DOT_SIZE = 11;

/**
 * Pastille rouge d'un titre, posée sur le fil. À mettre dans une vue sans marge de côté, large comme la colonne.
 * @param props.lineHeight Hauteur de la ligne du titre : la pastille est au milieu.
 */
export function TitleDot({ lineHeight }: { readonly lineHeight: number }) {
  const { colors } = useAppTheme();
  const { paddingLeft, threadX } = useReadingColumn();
  const place = { left: threadX - paddingLeft - DOT_SIZE / 2, top: (lineHeight - DOT_SIZE) / 2 };
  return (
    <View style={[styles.dot, place, { backgroundColor: colors.rubric, borderColor: colors.inkSoft }]} />
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: RADIUS.round,
    borderWidth: STROKE.hair,
  },
});
