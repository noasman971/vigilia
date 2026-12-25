import { useLocalSearchParams } from 'expo-router';
import { PrayerPage } from '../../screens/prayers/prayer-page';

export default function PrayerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PrayerPage prayerId={id} />;
}
