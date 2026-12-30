import { DayLectioScreen } from '../../screens/day-lectio/day-lectio-screen';
import { useDayMeditations } from '../../screens/day-lectio/use-day-lectio';
import { LectioScreen } from '../../screens/lectio/lectio-screen';

/** La lectio du jour ; sans ses méditations, le plan de 260 jours, comme dans l'app publique. */
export default function LectioRoute() {
  return useDayMeditations().length > 0 ? <DayLectioScreen /> : <LectioScreen />;
}
