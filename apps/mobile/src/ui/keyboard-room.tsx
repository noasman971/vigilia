import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';

/**
 * Laisse sa place au clavier. Android réduit déjà la fenêtre : une marge de plus y monterait le champ deux
 * fois trop haut (vu sur l'émulateur, le 23 décembre 2026). iOS pose le clavier par-dessus l'écran.
 */
export function KeyboardRoom({ children }: { readonly children: ReactNode }) {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.room}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ room: { flex: 1 } });
