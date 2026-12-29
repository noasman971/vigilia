import { useLocalSearchParams } from 'expo-router';
import { LectioReadingScreen } from '../../screens/lectio/lectio-reading-screen';

export default function LectioReadingRoute() {
  const { jour } = useLocalSearchParams<{ jour: string }>();
  return <LectioReadingScreen day={Number(jour)} />;
}
