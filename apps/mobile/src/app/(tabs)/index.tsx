import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { takeLaunchResume } from '../../navigation/launch-resume';
import { TodayScreen } from '../../screens/today/today-screen';
import { Screen } from '../../ui/screen';

/**
 * Aujourd'hui. Dans Expo Go, le routeur ne consulte pas `+native-intent` : la reprise du lancement passe alors
 * par ici, sans montrer Aujourd'hui. Dans l'app installée, elle est déjà prise.
 */
export default function TodayRoute() {
  const router = useRouter();
  const [resumed, setResumed] = useState(takeLaunchResume);
  useFocusEffect(
    useCallback(() => {
      if (resumed === null) return undefined;
      if (resumed.kind === 'rosary') {
        router.navigate('/chapelet');
      } else {
        const { date, massNumber } = resumed;
        router.navigate({ pathname: '/messe', params: { date, messe: String(massNumber) } });
      }
      // Quitté pour la messe ou le chapelet, l'écran redevient Aujourd'hui.
      return () => setResumed(null);
    }, [resumed, router]),
  );
  return resumed === null ? <TodayScreen /> : <Screen />;
}
