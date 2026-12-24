import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { STROKE } from '../theme/tokens';

type DoubleRuleProps = {
  /** Vrai : le filet qui ferme la page de titre, le trait fort en bas. */
  readonly isEnd?: boolean;
};

/** Filet double de la page de titre : un trait fort et un trait fin. */
export function DoubleRule({ isEnd = false }: DoubleRuleProps) {
  const { colors } = useAppTheme();
  const color = { backgroundColor: colors.ink };
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={isEnd ? styles.end : styles.start}
    >
      <View style={[styles.strong, color]} />
      <View style={[styles.fine, color]} />
    </View>
  );
}

const styles = StyleSheet.create({
  start: { gap: STROKE.medium },
  end: { flexDirection: 'column-reverse', gap: STROKE.medium },
  strong: { height: STROKE.medium },
  fine: { height: STROKE.hair },
});
