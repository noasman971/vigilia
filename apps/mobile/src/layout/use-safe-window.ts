import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WindowSize } from './screen-shape';

/**
 * Fenêtre où un écran écrit. Téléphone couché, l'encoche et les boutons d'Android passent sur les côtés : leur
 * largeur est ôtée ici, une fois pour toutes, et `Screen` pose ses enfants dans la place qui reste.
 */
export function useSafeWindow(): WindowSize {
  const { width, height, fontScale } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  return { width: width - left - right, height, fontScale };
}
