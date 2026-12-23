import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { todayInPhoneTimeZone } from './day-view';
import { countMillisecondsToNextDay } from './day-clock';

/** Prévient à minuit, et au retour dans l'app : un téléphone en veille retient les minuteurs. */
function subscribeToDay(notify: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const waitForMidnight = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      notify();
      waitForMidnight();
    }, countMillisecondsToNextDay(new Date()));
  };
  const appState = AppState.addEventListener('change', (state) => {
    if (state !== 'active') return;
    notify();
    waitForMidnight();
  });
  waitForMidnight();
  return () => {
    clearTimeout(timer);
    appState.remove();
  };
}

/** Jour civil du téléphone, « 2026-12-23 » ; suit minuit et le changement de fuseau. */
export function useToday(): string {
  return useSyncExternalStore(subscribeToDay, () => todayInPhoneTimeZone(new Date()));
}
