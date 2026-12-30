import { useLocalSearchParams } from 'expo-router';
import { readDateParam } from '../../navigation/address-params';
import { DayPrayerScreen } from '../../screens/day-lectio/day-prayer-screen';

/** `/lectio/jour?date=2026-12-30` ; sans date, la prière d'aujourd'hui. */
export default function DayPrayerRoute() {
  const { date } = useLocalSearchParams();
  return <DayPrayerScreen askedDate={readDateParam(date)} />;
}
