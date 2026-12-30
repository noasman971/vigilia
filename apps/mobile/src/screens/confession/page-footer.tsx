import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SPACE } from '../../theme/tokens';

/** Bas d'une page seule : ses boutons, toujours à portée. */
export function PageFooter({ children }: { readonly children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return <View style={[styles.footer, { paddingBottom: Math.max(bottom, SPACE[3]) }]}>{children}</View>;
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[3],
    paddingHorizontal: SPACE[4],
    paddingTop: SPACE[3],
  },
});
