import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

/**
 * Mise en page racine de l'app.
 *
 * Une pile de navigation sans en-tête, aux couleurs claires ou sombres selon le réglage du téléphone.
 * Les thèmes propres à Vigilia (dont le thème « église ») remplaceront ceux d'Expo Router en phase 3.
 */
export default function RootLayout() {
  const colorScheme = useColorScheme();
  const navigationTheme = colorScheme === 'dark' ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider value={navigationTheme}>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
