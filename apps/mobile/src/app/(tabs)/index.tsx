import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import type { LaunchResume } from '../../navigation/launch-address';
import { takeLaunchResume } from '../../navigation/launch-resume';
import { TodayScreen } from '../../screens/today/today-screen';
import { Screen } from '../../ui/screen';

function openResumed(router: ReturnType<typeof useRouter>, resumed: LaunchResume): void {
  switch (resumed.kind) {
    case 'mass': {
      const { date, massNumber } = resumed;
      return router.navigate({ pathname: '/messe', params: { date, messe: String(massNumber) } });
    }
    case 'office':
      return router.navigate('/office');
    case 'rosary':
      return router.navigate('/chapelet');
    case 'mercy':
      return router.navigate({ pathname: '/chapelet', params: { forme: 'mercy' } });
  }
}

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
      openResumed(router, resumed);
      // Quitté pour ce qui se rouvre, l'écran redevient Aujourd'hui.
      return () => setResumed(null);
    }, [resumed, router]),
  );
  return resumed === null ? <TodayScreen /> : <Screen />;
}
