/** Marque de la phrase que la voix lit : le fond d'un élément choisi, où l'encre secondaire ne tiendrait pas. Pur. */
import type { ThemeColors } from './tokens.ts';

type ReadMark = { readonly backgroundColor: string; readonly color: string };

export const describeRead = (
  colors: ThemeColors,
  tone: 'ink' | 'inkSoft' | 'rubric' | 'dropCap' = 'ink',
): ReadMark => ({
  backgroundColor: colors.selected,
  color: colors[tone === 'inkSoft' ? 'ink' : tone],
});
