import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';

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

/**
 * Hauteur du clavier ouvert, sinon 0. De quoi faire défiler, jamais seul moyen de voir un champ : dans une fenêtre
 * `Modal`, Android peut ne pas dire que le clavier est là (**supposé**).
 * @param isNeeded Faux : rien n'est écouté.
 */
export function useKeyboardHeight(isNeeded: boolean): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!isNeeded) return;
    const subscriptions = [
      Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => setHeight(endCoordinates.height)),
      Keyboard.addListener('keyboardDidHide', () => setHeight(0)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, [isNeeded]);
  return height;
}

const styles = StyleSheet.create({ room: { flex: 1 } });
