import { useTheme } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

/**
 * Écran d'accueil provisoire.
 *
 * Il prouve seulement que l'app s'ouvre. Les vrais écrans arrivent en phase 3,
 * avec les jetons du design system à la place des styles ci-dessous.
 */
export default function HomeScreen() {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        Vigilia
      </Text>
      <Text style={[styles.subtitle, { color: colors.text }]}>Application en construction</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 18,
    textAlign: 'center',
  },
});
