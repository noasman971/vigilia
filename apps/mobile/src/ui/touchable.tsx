import { useState, type ReactNode, type Ref } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  type HostInstance,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { toReaderProps } from '../accessibility/reader-words';
import { useAppTheme } from '../theme/app-theme';
import { STROKE, TARGET } from '../theme/tokens';

/** Opacité d'une touche sous le doigt, en part de la sienne. */
const PRESSED_OPACITY = 0.75;
/** Un doigt qui fait défiler la page ne change pas ce qu'il traverse, en ms. Un toucher bref répond sans attendre. */
const PRESS_DELAY = 130;

function describePressed(style: StyleProp<ViewStyle>): ViewStyle {
  const { opacity } = StyleSheet.flatten(style) ?? {};
  return { opacity: (typeof opacity === 'number' ? opacity : 1) * PRESSED_OPACITY };
}

export type TouchableProps = Omit<PressableProps, 'style' | 'children'> & {
  readonly ref?: Ref<HostInstance>;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
};

/**
 * Tout ce qui se touche : 48 dp au moins, un peu plus pâle sous le doigt, un cadre quand un clavier y arrive. Son fond ne
 * change jamais sous le doigt : un nom écrit en clair y disparaîtrait. Le cadre est dessiné à l'intérieur : aucune barre
 * voisine ne le cache. Le lecteur d'écran de l'iPhone a ses propres mots (`toReaderProps`).
 */
export function Touchable({
  accessibilityRole = 'button',
  accessibilityState,
  accessibilityValue,
  style,
  onFocus,
  onBlur,
  children,
  ...rest
}: TouchableProps) {
  const { colors } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  return (
    <Pressable
      unstable_pressDelay={PRESS_DELAY}
      {...rest}
      {...toReaderProps(Platform.OS, { accessibilityRole, accessibilityState, accessibilityValue })}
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
        pressed && describePressed(style),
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
