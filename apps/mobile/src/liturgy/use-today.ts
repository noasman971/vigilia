import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { todayInPhoneTimeZone } from './day-view';
import { countMillisecondsToNextDay, countMillisecondsToNextHour } from './day-clock';

/**
 * Prévient à chaque échéance, et au retour dans l'app : un téléphone en veille retient les minuteurs.
 * @param countDelay Durée jusqu'à la prochaine échéance, en millisecondes.
 */
const createClockSubscription =
  (countDelay: (now: Date) => number) =>
  (notify: () => void): (() => void) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waitForNext = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        notify();
        waitForNext();
      }, countDelay(new Date()));
    };
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      notify();
      waitForNext();
    });
    waitForNext();
    return () => {
      clearTimeout(timer);
      appState.remove();
    };
  };

const subscribeToDay = createClockSubscription(countMillisecondsToNextDay);
const subscribeToHour = createClockSubscription(countMillisecondsToNextHour);

/** Jour civil du téléphone, « 2026-12-23 » ; suit minuit et le changement de fuseau. */
export function useToday(): string {
  return useSyncExternalStore(subscribeToDay, () => todayInPhoneTimeZone(new Date()));
}

/** Heure du téléphone, de 0 à 23. */
export function usePhoneHour(): number {
  return useSyncExternalStore(subscribeToHour, () => new Date().getHours());
}
