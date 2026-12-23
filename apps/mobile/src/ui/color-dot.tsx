import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { StyleSheet, View } from 'react-native';
import { FONT_HEIGHTS } from '../prayer-text/font-metrics.generated';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { resolveTypeSize, type TypeName } from '../theme/typography';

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

type InlineColorDotProps = Omit<ColorDotProps, 'size'> & {
  /** Taille du texte qui la porte. */
  readonly type: TypeName;
};

/**
 * Pastille à l'intérieur d'un texte, devant son premier mot : dans une ligne centrée, elle reste sur la
 * première quand les mots en prennent deux. Le téléphone pose une telle vue sur la ligne de base ; elle
 * descend ensuite au milieu de la ligne, là où `ColorLineRow` la met à côté des mots.
 */
export function InlineColorDot({ type, ...dot }: InlineColorDotProps) {
  const { shape } = useAppTheme();
  const { fontSize } = resolveTypeSize(type, shape.fontScale, shape.width);
  const side = DOT_SIZE * shape.fontScale;
  const { ascent, descent } = FONT_HEIGHTS.text;
  const drop = side / 2 - (fontSize * (ascent - descent)) / 2;
  return (
    <View style={{ width: side + SPACE[2], height: side, transform: [{ translateY: drop }] }}>
      <ColorDot {...dot} size={side} />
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
