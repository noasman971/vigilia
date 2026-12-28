import { useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { readChurchDirectory } from '../../churches/church-directory';
import type { Place } from '../../churches/church-types';
import { useDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';

/** Annuaire des églises ; `null` si la bibliothèque n'en a pas. */
export function useChurchDirectory() {
  const library = useLibrary();
  return useMemo(() => readChurchDirectory(library), [library]);
}

/** Sans le relevé de Montréal, qui donne ses quartiers. */
const DOWNTOWN = ['Centre-ville', 45.5, -73.57] as const;

/** Lieu d'où l'on cherche : celui qu'on a choisi, sinon le premier de la liste. */
export function useChurchPlace(): Place {
  const directory = useChurchDirectory();
  const { place } = useDiary();
  const [first] = directory?.hand.places ?? [];
  return useMemo(() => {
    if (place !== null) return place;
    const [name, lat, lon] = first ?? DOWNTOWN;
    return { name: `${name}, Montréal`, lat, lon };
  }, [place, first]);
}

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
