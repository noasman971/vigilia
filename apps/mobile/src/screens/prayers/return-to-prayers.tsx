import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Screen } from '../../ui/screen';

/** Adresse sans prière : retour à la liste. `dismissTo` et non `Redirect`, qui empilerait d'autres onglets. */
export function ReturnToPrayers() {
  const router = useRouter();
  useFocusEffect(useCallback(() => router.dismissTo('/prieres'), [router]));
  return <Screen />;
}
