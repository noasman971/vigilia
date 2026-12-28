import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { todayInPhoneTimeZone } from '../../liturgy/day-view';
import { useChosenDay } from '../../liturgy/chosen-day';
import { useToday } from '../../liturgy/use-today';
import { followMass, type FollowedMass, type MassRequest } from './mass-request';

/**
 * Jour du téléphone, sauf que minuit ne change pas une messe sous les yeux de qui la suit : le jour nouveau
 * arrive quand on revient à l'écran, ou à l'app.
 */
function useTodayForMass(): string {
  const today = useToday();
  const isFocused = useIsFocused();
  const [shownDay, setShownDay] = useState(today);
  if (!isFocused && shownDay !== today) setShownDay(today);
  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') setShownDay(todayInPhoneTimeZone(new Date()));
    });
    return () => appState.remove();
  }, []);
  return shownDay;
}

/** Messe que l'écran montre, pour une demande. */
export function useFollowedMass(request: MassRequest): FollowedMass {
  const day = useTodayForMass();
  const today = useToday();
  const chosen = useChosenDay();
  // Un jour choisi à l'accueil est aussi celui de la messe, sauf si l'adresse en demande un autre.
  const wanted = request.date === null && chosen !== today ? { ...request, date: chosen } : request;
  const [followed, setFollowed] = useState(() => followMass(null, wanted, day));
  const next = followMass(followed, wanted, day);
  if (next !== followed) setFollowed(next);
  return next;
}
