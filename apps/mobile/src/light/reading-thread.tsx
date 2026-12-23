import { StyleSheet, View } from 'react-native';
import type { ReadingMark } from '../reading/reading-types';
import type { ThreadTrace } from '../reading/thread-trace';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, STROKE } from '../theme/tokens';

type ReadingThreadProps = {
  readonly x: number;
  readonly trace: ThreadTrace;
  readonly marks: readonly ReadingMark[];
  readonly markIndex: number;
  /** Hauteur de la barre d'état : le fil la traverse. */
  readonly topInset: number;
};

const NODE_SIZE = 5;
const LINE_OPACITY = 0.55;
const AHEAD_OPACITY = 0.5;

/** Fil de la page et un nœud par partie ; les nœuds déjà passés sont pleins. */
export function ReadingThread({ x, trace, marks, markIndex, topInset }: ReadingThreadProps) {
  const { colors } = useAppTheme();
  const paint = { backgroundColor: colors.contour };
  return (
    <>
      <View style={[styles.line, paint, { left: x - STROKE.hair / 2, top: -topInset }]} />
      {marks.map((mark, index) => {
        // Le premier point de la trace est le bout du fil. Un sous-repère compte, mais n'a pas de nœud.
        const position = trace.positions[index + 1];
        if (mark.parentId !== null || position === undefined) return null;
        const place = { left: x - NODE_SIZE / 2, top: position - NODE_SIZE / 2 };
        return (
          <View
            key={mark.id}
            style={[styles.node, paint, place, { opacity: index < markIndex ? 1 : AHEAD_OPACITY }]}
          />
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  line: { position: 'absolute', bottom: 0, width: STROKE.hair, opacity: LINE_OPACITY },
  node: { position: 'absolute', width: NODE_SIZE, height: NODE_SIZE, borderRadius: RADIUS.round },
});
