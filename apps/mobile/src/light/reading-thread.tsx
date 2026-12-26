import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { STROKE } from '../theme/tokens';

type ReadingThreadProps = {
  readonly x: number;
  /** Hauteur de la barre d'état : le fil la traverse. */
  readonly topInset: number;
};

/** Fil de la page ; chaque titre y pose sa pastille. */
export function ReadingThread({ x, topInset }: ReadingThreadProps) {
  const { colors } = useAppTheme();
  const place = { left: x - STROKE.hair / 2, top: -topInset };
  return <View style={[styles.line, place, { backgroundColor: colors.contour }]} />;
}

const styles = StyleSheet.create({
  line: { position: 'absolute', bottom: 0, width: STROKE.hair, opacity: 0.55 },
});
