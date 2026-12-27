import { useRouter } from 'expo-router';
import { useDayWords } from '../../companion/use-texts';
import { showInCalendar } from '../../liturgy/chosen-day';

/** Ouvre une fête : l'accueil à ce jour, sur son calendrier ; sans les noms français, sa messe. */
export function useOpenFeast(today: string): (date: string) => void {
  const router = useRouter();
  const hasFrench = useDayWords() !== null;
  return (date) => {
    if (!hasFrench) return router.navigate({ pathname: '/messe', params: { date } });
    showInCalendar(date, today);
    router.dismissTo('/');
  };
}
