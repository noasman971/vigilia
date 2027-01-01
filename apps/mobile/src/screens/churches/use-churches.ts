import { useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { hasChurches, readChurchDirectory } from '../../churches/church-directory';
import type { Place } from '../../churches/church-types';
import { useDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';
import { useConfessioUpdate } from './confessio-updates';

/** Annuaire des églises, avec les derniers horaires reçus ; `null` si la bibliothèque n'en a pas. */
export function useChurchDirectory() {
  const library = useLibrary();
  const update = useConfessioUpdate(library);
  return useMemo(() => readChurchDirectory(library, update), [library, update]);
}

/** Vrai si la bibliothèque a des églises : de quoi montrer un lien, sans ouvrir l'annuaire. */
export function useHasChurches(): boolean {
  const library = useLibrary();
  return useMemo(() => hasChurches(library), [library]);
}

/** Lieu d'où l'on cherche : la position du téléphone ou une ville choisie. `null` : aucun, et l'app n'en suppose pas. */
export const useChurchPlace = (): Place | null => useDiary().place;

const MINUTE = 60_000;

function subscribe(notify: () => void) {
  const timer = setInterval(notify, MINUTE);
  const appState = AppState.addEventListener('change', notify);
  return () => {
    clearInterval(timer);
    appState.remove();
  };
}

/** L'heure, à la minute : une confession finie quitte la liste. */
export function useMinute(): Date {
  const minute = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / MINUTE));
  return useMemo(() => new Date(minute * MINUTE), [minute]);
}
