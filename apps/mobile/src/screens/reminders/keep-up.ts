import { AppState } from 'react-native';

/** Mène un travail tout de suite, puis à chaque retour de l'app. @returns De quoi arrêter. */
export function keepUp(keep: () => Promise<void>): () => void {
  void keep();
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') void keep();
  });
  return () => subscription.remove();
}
