import { useReducedMotion } from 'react-native-reanimated';
import { useAccessibilityFlag } from './use-accessibility-flag';

/**
 * Le téléphone demande moins de mouvement. Reanimated connaît la réponse dès le premier rendu, mais ne la
 * relit jamais : elle sert de départ, puis le réglage est suivi en direct.
 */
export function useReducedMotionSetting(): boolean {
  return useAccessibilityFlag('reduceMotionChanged', useReducedMotion());
}
