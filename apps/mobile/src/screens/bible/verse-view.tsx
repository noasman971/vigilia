import { memo } from 'react';
import { StyleSheet, View, type TextStyle } from 'react-native';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { RunText } from '../../prayer-text/run-text';
import { buildRuns } from '../../prayer-text/runs';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, TARGET } from '../../theme/tokens';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';
import type { HighlightColor } from './bible-notes';
import { describeWash, HIGHLIGHT_NAMES } from './highlight-paint';
import type { PsalmVerse } from './psalter';

/** Blanc au-dessus et au-dessous d'un verset, en part du corps. */
const VERSE_GAP = 0.225;
const NOTE_ICON_SIZE = 15;
/** Un doigt qui fait défiler la page ne voile pas le verset sous lui, en ms. */
const PRESS_DELAY = 120;

type VerseViewProps = {
  readonly verse: PsalmVerse;
  readonly isChosen: boolean;
  readonly color: HighlightColor | null;
  readonly hasNote: boolean;
  readonly onToggle: (line: number) => void;
  /** Dit la hauteur du verset dans le psaume, une fois posé. */
  readonly onPlace?: (top: number) => void;
};

/** Verset qui se choisit : son numéro rouge, son texte, son surlignage, le signe de sa note en marge. */
export const VerseView = memo(function VerseView(props: VerseViewProps) {
  const { verse, isChosen, color, hasNote, onToggle, onPlace } = props;
  const { name: theme, colors } = useAppTheme();
  const { size } = usePrayerMetrics();
  const chosen: TextStyle = {
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
    textDecorationColor: colors.rubric,
  };
  const marks = [color !== null && `surligné en ${HIGHLIGHT_NAMES[color]}`, hasNote && 'avec une note'];
  return (
    <Touchable
      accessibilityLabel={
        [`Verset ${verse.number}`, ...marks].filter(Boolean).join(', ') + ` : ${verse.spoken}`
      }
      accessibilityState={{ selected: isChosen }}
      unstable_pressDelay={PRESS_DELAY}
      onPress={() => onToggle(verse.line)}
      onLayout={onPlace === undefined ? undefined : ({ nativeEvent }) => onPlace(nativeEvent.layout.y)}
      style={[
        styles.verse,
        { paddingVertical: size * VERSE_GAP },
        color !== null && { backgroundColor: describeWash(color, theme) },
      ]}
    >
      {/* Repeint à sa place, un texte se coupe à sa boîte : une vue neuve (voir `AppText`). */}
      <RunText
        key={`${theme} ${isChosen}`}
        runs={buildRuns(verse.pieces)}
        style={isChosen ? chosen : undefined}
      />
      {hasNote && (
        <View style={styles.note}>
          <Icon name="note" size={NOTE_ICON_SIZE} color={colors.rubric} />
        </View>
      )}
    </Touchable>
  );
});

const styles = StyleSheet.create({
  // Déborde de la colonne : le surlignage dépasse un peu le texte, sans le serrer.
  verse: {
    minHeight: TARGET.minimum,
    marginHorizontal: -SPACE[1],
    paddingHorizontal: SPACE[1],
    borderRadius: RADIUS.small,
  },
  note: { position: 'absolute', top: SPACE[2], right: -(NOTE_ICON_SIZE + 1) },
});
