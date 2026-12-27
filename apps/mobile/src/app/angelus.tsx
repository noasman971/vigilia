import { findPrayer } from '../companion/texts';
import { useDevotions } from '../companion/use-texts';
import { chooseAngelus } from '../devotions/angelus';
import { useToday } from '../liturgy/use-today';
import { CompanionPrayerScreen } from '../screens/moment/companion-prayer-screen';
import { AngelusPage } from '../screens/prayers/angelus-page';

/** L'Angélus de la bibliothèque ; sans lui, ou au temps pascal, la page qui a le *Regina cæli*. */
export default function AngelusRoute() {
  const hasText = findPrayer(useDevotions(), 'angelus') !== null;
  const isAngelus = chooseAngelus(useToday()) === 'angelus';
  return hasText && isAngelus ? <CompanionPrayerScreen prayerId="angelus" /> : <AngelusPage />;
}
