import { useLocalSearchParams } from 'expo-router';
import { ANGELUS_ID } from '../../devotions/angelus';
import { CompanionPrayerScreen } from '../../screens/moment/companion-prayer-screen';
import { AngelusPage } from '../../screens/prayers/angelus-page';

/** Une prière de la bibliothèque. L'Angélus a sa page, avec le *Regina cæli* : une ancienne adresse y mène aussi. */
export default function CompanionPrayerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return id === ANGELUS_ID ? <AngelusPage /> : <CompanionPrayerScreen prayerId={id} />;
}
