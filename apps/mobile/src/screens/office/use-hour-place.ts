import { useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { saveHourPosition, type HourPosition } from '../../preferences/hour-position';
import { preferences } from '../../preferences/store';
import { isSamePlace, type LinePlace, type RestPlace } from '../../reading/line-place';
import {
  findPlaceInHour,
  forgetPlaceInHour,
  isWorthKeeping,
  noteDeparture,
  type HourAddress,
} from './hour-place';

type PlaceInHour = {
  /** Place à reprendre à l'ouverture, ou `null`. */
  readonly start: HourPosition | null;
  /** À appeler quand la page s'arrête. */
  readonly keepPlace: (place: RestPlace) => void;
};

/**
 * Place de lecture d'une heure, lue une fois et gardée à chaque arrêt : mêmes règles que `useMassPlace`. De plus, une heure
 * lue jusqu'au bout oublie la sienne : elle ne se reprend pas à la place de l'heure du moment. Remonter la garde de nouveau.
 */
export function useHourPlace({ date, hour, book }: HourAddress): PlaceInHour {
  const navigation = useNavigation();
  const [start] = useState(() => findPlaceInHour(preferences, { date, hour, book }, new Date()));
  const lastPlace = useRef<LinePlace | null>(start);

  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'background' || !navigation.isFocused()) return;
      noteDeparture(preferences, { date, hour, book }, new Date());
    });
    return () => appState.remove();
  }, [navigation, date, hour, book]);

  const keepPlace = ({ blockId, part, isEndInView }: RestPlace) => {
    if (!navigation.isFocused()) return;
    if (isEndInView) {
      lastPlace.current = null;
      forgetPlaceInHour(preferences, { date, hour, book }, new Date());
      return;
    }
    if (isSamePlace(lastPlace.current, { blockId, part })) return;
    if (!isWorthKeeping({ date, hour, book }, new Date())) return;
    lastPlace.current = { blockId, part };
    saveHourPosition(preferences, { date, hour, book, blockId, part, savedAt: Date.now() });
  };
  return { start, keepPlace };
}
