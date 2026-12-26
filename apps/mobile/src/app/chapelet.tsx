import { useLocalSearchParams } from 'expo-router';
import { readRosaryRequest } from '../screens/rosary/rosary-request';
import { RosaryScreen } from '../screens/rosary/rosary-screen';

export default function RosaryRoute() {
  const { serie, mystere, forme } = useLocalSearchParams<{
    serie?: string;
    mystere?: string;
    forme?: string;
  }>();
  // Une autre adresse est un autre chapelet : l'écran repart de ce qu'elle demande.
  return (
    <RosaryScreen key={`${serie} ${mystere} ${forme}`} request={readRosaryRequest(serie, mystere, forme)} />
  );
}
