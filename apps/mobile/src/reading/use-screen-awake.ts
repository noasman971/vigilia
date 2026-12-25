import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

/**
 * Écran allumé pendant une prière. Suivi par écran affiché, pas par composant monté : un onglet quitté reste
 * monté, et l'écran resterait allumé partout.
 * @param isKeptAwake Réglage « Garder l'écran allumé ».
 * @param tag Étiquette de l'écran. Une par écran : celui qu'on quitte n'éteint pas celui qui s'ouvre.
 */
export function useScreenAwake(isKeptAwake: boolean, tag: string): void {
  useFocusEffect(
    useCallback(() => {
      if (!isKeptAwake) return undefined;
      // Un refus du téléphone laisse seulement l'écran s'éteindre comme d'habitude.
      activateKeepAwakeAsync(tag).catch(() => undefined);
      return () => {
        deactivateKeepAwake(tag).catch(() => undefined);
      };
    }, [isKeptAwake, tag]),
  );
}
