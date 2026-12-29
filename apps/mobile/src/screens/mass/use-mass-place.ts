import { useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { saveReadingPosition, type ReadingPosition } from '../../preferences/reading-position';
import { preferences } from '../../preferences/store';
import { isSamePlace, type LinePlace } from '../../reading/line-place';
import { findPlaceInMass, isWorthKeeping, noteDeparture } from './mass-place';

type PlaceInMass = {
  /** Place à reprendre à l'ouverture, ou `null`. */
  readonly start: ReadingPosition | null;
  /** À appeler quand la page s'arrête. */
  readonly keepPlace: (place: LinePlace) => void;
};

/**
 * Place de lecture d'une messe, lue une fois et gardée à chaque arrêt.
 *
 * Seul l'écran affiché écrit, et seulement si la place a changé : après « Effacer », les réglages reviennent au
 * départ et la page cachée se remet en page, sans réécrire la place effacée.
 */
export function useMassPlace(date: string, massNumber: number): PlaceInMass {
  const navigation = useNavigation();
  const [start] = useState(() => findPlaceInMass(preferences, { date, massNumber }, new Date()));
  const lastPlace = useRef<LinePlace | null>(start);

  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'background' || !navigation.isFocused()) return;
      noteDeparture(preferences, { date, massNumber }, new Date());
    });
    return () => appState.remove();
  }, [navigation, date, massNumber]);

  const keepPlace = ({ blockId, part }: LinePlace) => {
    if (!navigation.isFocused() || isSamePlace(lastPlace.current, { blockId, part })) return;
    if (!isWorthKeeping(preferences, { date, massNumber }, new Date())) return;
    lastPlace.current = { blockId, part };
    saveReadingPosition(preferences, { date, massNumber, blockId, part, savedAt: Date.now() });
  };
  return { start, keepPlace };
}
