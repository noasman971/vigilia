import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { notificationPort } from '../../reminders/notification-port';

type Permission = {
  /** Vrai tant que le téléphone laisse l'app rappeler ; relu au retour des réglages du téléphone. */
  readonly isAllowed: boolean;
  /** Demande l'autorisation, si elle peut encore se demander. À appeler quand un rappel s'allume, jamais au lancement. */
  readonly ask: () => Promise<void>;
};

/** @param isOn Vrai si un rappel est allumé : sans rappel, l'autorisation ne se lit pas. */
export function usePermission(isOn: boolean): Permission {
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
  const ask = async () => {
    try {
      setAllowed(await notificationPort.askPermission());
    } catch (error) {
      console.warn('Autorisation non demandée.', error);
      setAllowed(false);
    }
  };
  return { isAllowed, ask };
}
