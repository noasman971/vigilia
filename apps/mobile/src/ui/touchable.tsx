import { useState, type ReactNode, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  type HostInstance,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { STROKE, TARGET } from '../theme/tokens';

/** Voile d'une touche : la couleur « choisi » à 60 %, écrite en fin de « #rrggbb ». */
const PRESSED_ALPHA = '99';

export type TouchableProps = Omit<PressableProps, 'style' | 'children'> & {
  readonly ref?: Ref<HostInstance>;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
};

/**
 * Tout ce qui se touche : 48 dp au moins, un voile quand le doigt appuie, un cadre quand un clavier y
 * arrive. Le cadre est dessiné à l'intérieur : aucune barre voisine ne le cache.
 */
export function Touchable({ style, onFocus, onBlur, children, ...rest }: TouchableProps) {
  const { colors } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={({ pressed }) => [
        styles.target,
        style,
        pressed && { backgroundColor: colors.selected + PRESSED_ALPHA },
        isFocused && [styles.focused, { outlineColor: colors.focus }],
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { minHeight: TARGET.normal, minWidth: TARGET.normal, justifyContent: 'center' },
  focused: { outlineStyle: 'solid', outlineWidth: STROKE.strong, outlineOffset: -STROKE.strong },
});
