import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';

/** Un ou deux grands boutons sur une ligne, aux marges de la page. */
export function ButtonLine({ children }: { readonly children: ReactNode }) {
  return <View style={styles.line}>{children}</View>;
}

/** Place d'un bouton qui prend toute sa part de la ligne. */
export const WIDE_BUTTON = { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 50 } as const;

/** La même place pour deux boutons côte à côte : en grand texte, chacun a la largeur de son nom, et le second passe à la ligne. */
const NATURAL_BUTTON = { ...WIDE_BUTTON, flexBasis: 'auto' } as const;

/** Place de chacun de deux boutons sur une ligne : un nom ne se coupe jamais. */
export function useSharedButton() {
  return useAppTheme().shape.isVeryNarrow ? NATURAL_BUTTON : WIDE_BUTTON;
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: SPACE[3], paddingHorizontal: SPACE[5], paddingTop: SPACE[4] },
});
