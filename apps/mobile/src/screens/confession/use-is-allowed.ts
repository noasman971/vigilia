import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { notificationPort } from '../../reminders/notification-port';

/** Vrai tant que le téléphone laisse l'app rappeler ; relu au retour des réglages du téléphone. */
export function useIsAllowed(isOn: boolean) {
  const [isAllowed, setAllowed] = useState(true);
  useEffect(() => {
    if (!isOn) return;
    const read = () => {
      notificationPort
        .isAllowed()
        .then(setAllowed)
        .catch((error: unknown) => console.warn('Autorisation illisible.', error));
    };
    read();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && read());
    return () => subscription.remove();
  }, [isOn]);
  return { isAllowed, setAllowed };
}
