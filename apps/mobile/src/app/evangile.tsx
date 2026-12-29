import { useLocalSearchParams } from 'expo-router';
import { readDateParam } from '../navigation/address-params';
import { GospelScreen } from '../screens/gospel/gospel-screen';

/** `/evangile?date=2026-12-26` ; sans date, celui d'aujourd'hui. */
export default function GospelRoute() {
  const { date } = useLocalSearchParams();
  return <GospelScreen askedDate={readDateParam(date)} />;
}
