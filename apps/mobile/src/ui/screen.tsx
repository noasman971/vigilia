import { StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';
import { AppText } from './app-text';

/**
 * Écran entier au fond du thème : aucune image blanche ou grise entre deux écrans. Ses enfants sont posés entre
 * les marges de côté du téléphone couché (encoche, boutons) ; `shape.width` est la largeur qui leur reste. Un fond
 * qui doit toucher les bords les rejoint par `useSideBleed`.
 */
export function Screen({ style, children, ...rest }: ViewProps) {
  const { colors } = useAppTheme();
  const { left, right } = useSafeAreaInsets();
  return (
    <View {...rest} style={[styles.screen, { backgroundColor: colors.background }, style]}>
      <View style={[styles.screen, { marginLeft: left, marginRight: right }]}>{children}</View>
    </View>
  );
}

/** Marges d'un texte posé à côté du fil : la plus large est du côté du fil, à droite en main gauche. */
export function useThreadMargins(): ViewStyle {
  const { margins } = useAppTheme();
  const { settings } = useSettings();
  const threadSide = margins.rail + margins.margin;
  return settings.hand === 'left'
    ? { paddingLeft: margins.margin, paddingRight: threadSide }
    : { paddingLeft: threadSide, paddingRight: margins.margin };
}

/** Zone qui défile sans passer sous l'heure et les signes du téléphone. Le fil, lui, monte jusqu'en haut. */
export function BelowStatusBar({ style, ...rest }: ViewProps) {
  const { top } = useSafeAreaInsets();
  return <View {...rest} style={[styles.screen, { marginTop: top }, style]} />;
}

/** Grand titre d'un écran, dans `BelowStatusBar` ; il laisse au fil sa marge. */
export function ScreenTitle({ children }: { readonly children: string }) {
  const sides = useThreadMargins();
  return (
    <View style={[styles.title, sides]}>
      <AppText type="day" heading>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { paddingTop: SPACE[10], paddingBottom: SPACE[5] },
});
