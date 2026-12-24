/** Mouvements de la lumière et des barres : une seule courbe, une durée du thème. */
import { Easing, ReduceMotion, type WithTimingConfig } from 'react-native-reanimated';
import { CURVE } from '../theme/tokens';

/**
 * Réglage d'un mouvement. `duration` vient de `useAppTheme` et vaut déjà 0 si le mouvement est réduit :
 * Reanimated, lui, ne lit ce réglage du téléphone qu'au lancement. Worklet : les barres l'appellent pendant le
 * défilement.
 */
export function describeTiming(duration: number): WithTimingConfig {
  'worklet';
  return { duration, easing: Easing.bezier(...CURVE), reduceMotion: ReduceMotion.Never };
}
