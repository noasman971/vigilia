import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/app-theme';
import { describeRimLayout, type RimLayout } from './rim-layout';

export type BottomSpace = RimLayout & {
  /** Marge du système sous les barres (geste d'accueil, boutons d'Android). */
  readonly inset: number;
  /** Place prise par les onglets : marge basse d'un écran d'onglet. */
  readonly tabSpace: number;
  /** Place prise par les onglets et la barre de lecture, blancs compris : marge basse d'une page de lecture. */
  readonly readingSpace: number;
};

/** Place que les barres du bas prennent sur cet écran. Elles sont posées par-dessus la page. */
export function useBottomSpace(): BottomSpace {
  const { shape } = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  const layout = describeRimLayout(shape);
  return {
    ...layout,
    inset: bottom,
    tabSpace: layout.tabRimHeight + bottom,
    readingSpace: layout.readingRimHeight + bottom,
  };
}
