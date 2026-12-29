/** Couleurs d'un jour de la carte du calendrier : sa pastille, son quantième, son contour. Pur. */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import type { ThemeColors, ThemeName } from '../../theme/tokens.ts';

/** Un jour du mois voisin garde un cinquième de sa couleur, en fin de « #rrggbb » : son quantième, à l'encre, se lit toujours. */
const OUTSIDE_STRENGTH = '33';

/** Encre du quantième, lisible sur sa pastille : de jour, les couleurs sont sombres ; de nuit, claires. */
function selectNumberInk(color: LiturgicalColor | null, name: ThemeName, colors: ThemeColors): string {
  if (color === null) return colors.ink;
  if (name === 'light') return color === 'white' || color === 'rose' ? colors.ink : colors.background;
  return color === 'black' ? colors.ink : colors.background;
}

/** Le contour montre le blanc de jour, et le noir de nuit. */
const needsContour = (color: LiturgicalColor | null, name: ThemeName): boolean =>
  color === (name === 'light' ? 'white' : 'black');

/** Couleurs d'un jour. `null` : sa couleur n'est pas encore calculée. */
export type DayPaint = { readonly ground: string; readonly ink: string; readonly contour: string };

/** Peint un jour ; celui d'un mois voisin (`isOutside`) est pâle, son quantième non. */
export function describeDayPaint(
  color: LiturgicalColor | null,
  name: ThemeName,
  colors: ThemeColors,
  isOutside: boolean,
): DayPaint {
  const full = color === null ? colors.selected : colors.liturgical[color];
  const contour = isOutside ? colors.hairline : colors.contour;
  return {
    ground: isOutside ? full + OUTSIDE_STRENGTH : full,
    ink: isOutside ? colors.ink : selectNumberInk(color, name, colors),
    contour: needsContour(color, name) ? contour : 'transparent',
  };
}
