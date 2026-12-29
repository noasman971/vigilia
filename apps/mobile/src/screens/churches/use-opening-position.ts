import { useEffect, useEffectEvent, useState } from 'react';
import type { Place } from '../../churches/church-types';
import { locateOnOpening } from './locate-me';
import { isOwnPosition } from './place-words';
import { readPositionPermission } from './position-permission';

/** Où en est la recherche d'un lieu à l'ouverture. */
export type PositionSearch = 'searching' | 'refused' | 'unavailable';

/**
 * Demande la position si le téléphone n'a jamais posé la question, la relit si elle est permise. Une ville choisie reste. Après
 * un refus, ne redemande jamais seul : le bouton « Autour de moi » est là pour cela.
 */
async function searchPosition(place: Place | null): Promise<PositionSearch> {
  if (place !== null && !isOwnPosition(place)) return 'searching';
  const permission = await readPositionPermission();
  if (permission === 'refused' || (place !== null && permission === 'unasked')) return 'refused';
  const status = await locateOnOpening();
  return status === 'found' ? 'searching' : status;
}

/** Cherche la position une fois, à l'ouverture de l'écran. */
export function useOpeningPosition(place: Place | null): PositionSearch {
  const [search, setSearch] = useState<PositionSearch>('searching');
  const readPlace = useEffectEvent(() => place);
  useEffect(() => {
    let isOpen = true;
    void searchPosition(readPlace()).then((found) => {
      if (isOpen) setSearch(found);
    });
    return () => void (isOpen = false);
  }, []);
  return search;
}
