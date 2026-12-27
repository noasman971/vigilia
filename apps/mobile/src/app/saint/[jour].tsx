import { useLocalSearchParams } from 'expo-router';
import { SaintScreen } from '../../screens/saints/saint-screen';

export default function SaintRoute() {
  const { jour } = useLocalSearchParams<{ jour: string }>();
  return <SaintScreen day={jour} />;
}
