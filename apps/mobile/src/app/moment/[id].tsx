import { useLocalSearchParams } from 'expo-router';
import { MomentScreen } from '../../screens/moment/moment-screen';

export default function MomentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MomentScreen moment={id} />;
}
