import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import type { LaunchResume } from '../../navigation/launch-address';
import { takeLaunchResume } from '../../navigation/launch-resume';
import { TodayScreen } from '../../screens/today/today-screen';
import { Screen } from '../../ui/screen';

function openResumed(router: ReturnType<typeof useRouter>, resumed: LaunchResume): void {
  switch (resumed.kind) {
    case 'reminder':
      return router.navigate(resumed.address);
    case 'mass': {
      const { date, massNumber } = resumed;
      return router.navigate({ pathname: '/messe', params: { date, messe: String(massNumber) } });
    }
    case 'office':
      return router.navigate('/office');
    case 'rosary':
      return router.navigate({ pathname: '/chapelet', params: { chapelet: resumed.rosary } });
  }
}

/**
 * Aujourd'hui. Sur Android, la messe ou l'office à reprendre, ou qu'un rappel ouvre, passe par ici, sans montrer Aujourd'hui, pour garder l'accueil
 * derrière lui (`+native-intent.ts`). Sinon, la reprise est déjà prise.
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
