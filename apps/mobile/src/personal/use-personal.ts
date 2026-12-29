import { useFocusEffect } from 'expo-router';
import { useCallback, useSyncExternalStore } from 'react';
import { todayInPhoneTimeZone } from '../liturgy/day-view';
import { preferences } from '../preferences/store';
import { isFavourite, markPrayed, toggleFavourite, type Favourite, type Personal } from './personal';
import { createPersonalSession } from './personal-session';

/** Une seule session pour toute l'app. L'effacement et la restauration des données appellent `reloadPersonal`. */
const session = createPersonalSession(preferences);

export const reloadPersonal = (): void => session.reload();

/** @returns Faux si le changement n'a pas pu être gardé : un écran dont le travail se perdrait le dit. */
export const changePersonal = (edit: (personal: Personal) => Personal): boolean => session.change(edit);

/** Prénom, favoris, intentions et jours de prière ; `changePersonal` les change. */
export const usePersonal = (): Personal => useSyncExternalStore(session.subscribe, session.get);

/** Un favori, et de quoi l'ajouter ou l'ôter. */
export function useFavourite(favourite: Favourite): {
  readonly isKept: boolean;
  readonly toggle: () => void;
} {
  const personal = usePersonal();
  return {
    isKept: isFavourite(personal, favourite),
    toggle: () => changePersonal((current) => toggleFavourite(current, favourite)),
  };
}

/** À appeler par l'écran d'une prière : l'ouvrir allume le cierge du jour. */
export function useLightCandle(): void {
  useFocusEffect(
    useCallback(() => {
      const today = todayInPhoneTimeZone(new Date());
      changePersonal((personal) => markPrayed(personal, today));
    }, []),
  );
}
