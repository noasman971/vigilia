import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, STROKE } from '../theme/tokens';

/** Côté en dp à 100 % : la hauteur des capitales du texte voisin. */
const DOT_SIZE = 15;

type ColorDotProps = {
  readonly color: LiturgicalColor;
  /** Autre couleur permise ce jour-là : la pastille est en deux moitiés. */
  readonly allowed?: LiturgicalColor | null;
  readonly size?: number;
};

/**
 * Pastille d'une couleur liturgique. Toujours à côté du nom de la couleur (`formatColorName`) : elle est
 * donc cachée au lecteur d'écran. Le contour la montre aussi en blanc sur clair et en noir sur sombre.
 */
export function ColorDot({ color, allowed, size }: ColorDotProps) {
  const { colors, shape } = useAppTheme();
  const side = size ?? DOT_SIZE * shape.fontScale;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.dot, { width: side, height: side, borderColor: colors.contour }]}
    >
      <View style={[styles.half, { backgroundColor: colors.liturgical[color] }]} />
      {allowed != null && <View style={[styles.half, { backgroundColor: colors.liturgical[allowed] }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    flexDirection: 'row',
    flexShrink: 0,
    overflow: 'hidden',
    borderRadius: RADIUS.round,
    borderWidth: STROKE.contour,
  },
  half: { flex: 1 },
});
