import { useRouter } from 'expo-router';
import { showInCalendar } from '../../liturgy/chosen-day';

/** Ouvre une fête : l'accueil à ce jour, sur son calendrier. */
export function useOpenFeast(today: string): (date: string) => void {
  const router = useRouter();
  return (date) => {
    showInCalendar(date, today);
    router.dismissTo('/');
  };
}
