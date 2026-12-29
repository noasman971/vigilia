import { useWindowDimensions } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WindowSize } from './screen-shape';

/**
 * Fenêtre où un écran écrit. Téléphone couché, l'encoche et les boutons d'Android passent sur les côtés : leur
 * largeur est ôtée ici, une fois pour toutes, et `Screen` pose ses enfants dans la place qui reste.
 *
 * La taille est celle de l'app mesurée à l'écran, pas `useWindowDimensions` : dans Expo Go sous Android, celle-ci a
 * déjà ôté l'encoche et les barres, ailleurs non. Mesure et encoche arrivent aussi ensemble : au téléphone tourné,
 * aucune mise en page ne se fait avec l'une et pas l'autre. Avant la première mesure, la fenêtre de React Native.
 */
export function useSafeWindow(): WindowSize {
  const window = useWindowDimensions();
  const frame = useSafeAreaFrame();
  const { left, right } = useSafeAreaInsets();
  const { width, height } = frame.width > 0 ? frame : window;
  return { width: width - left - right, height, fontScale: window.fontScale };
}
