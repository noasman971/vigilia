import { useAccessibilityFlag } from './use-accessibility-flag';

/**
 * Un lecteur d'écran ou un autre service d'accessibilité (interrupteur) est actif. Vrai tant que la réponse
 * manque : rien ne s'efface avant de savoir. Un gestionnaire de mots de passe compte aussi, sans danger.
 */
export function useScreenReader(): boolean {
  const isReaderOn = useAccessibilityFlag('screenReaderChanged', true);
  const isServiceOn = useAccessibilityFlag('accessibilityServiceChanged', true);
  return isReaderOn || isServiceOn;
}
