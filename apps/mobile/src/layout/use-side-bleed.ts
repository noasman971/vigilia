import type { ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Pour une barre ou un fond posé dans `Screen` : il va jusqu'aux bords du téléphone, et son contenu reste dans la
 * place utile. Sans effet tant que le téléphone est droit : les marges de côté y valent 0.
 */
export function useSideBleed(): ViewStyle {
  const { left, right } = useSafeAreaInsets();
  return { marginLeft: -left, marginRight: -right, paddingLeft: left, paddingRight: right };
}
