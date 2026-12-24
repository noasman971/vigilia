import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';

/**
 * Adresse que cette version ne connaît pas : retour à l'accueil, plutôt que la page d'erreur anglaise d'Expo
 * Router. `dismissTo` et non `Redirect`, qui empilerait une seconde copie des onglets.
 */
export default function UnknownAddress() {
  const router = useRouter();
  const { colors } = useAppTheme();
  useFocusEffect(useCallback(() => router.dismissTo('/'), [router]));
  return <View style={{ flex: 1, backgroundColor: colors.background }} />;
}
