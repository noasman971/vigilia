import { useLocalSearchParams } from 'expo-router';
import { CompanionPrayerScreen } from '../../screens/moment/companion-prayer-screen';

export default function CompanionPrayerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CompanionPrayerScreen prayerId={id} />;
}
