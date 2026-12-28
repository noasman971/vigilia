import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { todayInPhoneTimeZone } from '../../liturgy/day-view';
import { useChosenDay } from '../../liturgy/chosen-day';
import { useToday } from '../../liturgy/use-today';
import {
  askForDay,
  followDays,
  followMass,
  type FollowedMass,
  type MassDays,
  type MassRequest,
} from './mass-request';

/**
 * Jour du téléphone et jour choisi à l'accueil, sauf que minuit ne change ni la messe ni l'évangile sous les yeux de qui
 * les suit : le jour nouveau arrive quand on revient à l'écran, ou à l'app.
 */
export function useWatchedDays(): MassDays {
  const now = { today: useToday(), chosen: useChosenDay() };
  const isWatched = useIsFocused();
  const [days, setDays] = useState(now);
  const next = followDays(days, now, isWatched);
  if (next !== days) setDays(next);
  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const today = todayInPhoneTimeZone(new Date());
      // Un choix d'hier ne vaut plus.
      setDays((shown) => (shown.today === today ? shown : { today, chosen: today }));
    });
    return () => appState.remove();
  }, []);
  return next;
}

/** Messe que l'écran montre, pour une demande. */
export function useFollowedMass(request: MassRequest): FollowedMass {
  const days = useWatchedDays();
  const wanted = askForDay(request, days);
  const [followed, setFollowed] = useState(() => followMass(null, wanted, days.today));
  const next = followMass(followed, wanted, days.today);
  if (next !== followed) setFollowed(next);
  return next;
}
