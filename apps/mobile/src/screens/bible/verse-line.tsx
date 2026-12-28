import { memo } from 'react';
import { StyleSheet, View, type TextStyle } from 'react-native';
import type { Bible } from '../../library/library-types';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { RunText } from '../../prayer-text/run-text';
import type { PrayerRun } from '../../prayer-text/runs';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, TARGET, type ThemeColors } from '../../theme/tokens';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';
import type { HighlightColor } from './bible-notes';
import { describeWash, HIGHLIGHT_NAMES, pickInkOnWash } from './highlight-paint';
import type { ReadVerse } from './shelf';
import type { VersePlaces } from './verse-places';
import { buildAnswerRuns, buildVerseRuns, SECOND_STYLE } from './verse-runs';

/** Blanc au-dessus et au-dessous d'un verset, en part du corps. */
const VERSE_GAP = 0.225;
export const NOTE_ICON_SIZE = 15;
const COMMENT_ICON_SIZE = 17;
/** Souligné d'un verset choisi. */
export const describeChosen = (colors: ThemeColors): TextStyle => ({
  textDecorationLine: 'underline',
  textDecorationStyle: 'dotted',
  textDecorationColor: colors.rubric,
});

type VerseLineProps = {
  readonly verse: ReadVerse;
  readonly language: Bible['language'];
  /** Dans la seconde Bible : le même verset, puis ceux que la première n'a pas. */
  readonly seconds?: readonly ReadVerse[];
  readonly secondLanguage?: Bible['language'];
  readonly isChosen: boolean;
  readonly color: HighlightColor | null;
  readonly hasNote: boolean;
  readonly places: VersePlaces;
  readonly onToggle: (verse: number) => void;
  /** Ouvre le commentaire de ce verset, s'il en a un. */
  readonly onComment?: (verse: number) => void;
};

const say = ({ spoken, text }: ReadVerse): string => spoken ?? text;

function describeVerse({ verse, seconds = [], isChosen, color, hasNote }: VerseLineProps) {
  const marks = [color !== null && `surligné en ${HIGHLIGHT_NAMES[color]}`, hasNote && 'avec une note'];
  const others = seconds.map((second) =>
    second.number === verse.number ? say(second) : `Verset ${second.number} : ${say(second)}`,
  );
  return {
    accessibilityLabel: `${[`Verset ${verse.number}`, ...marks].filter(Boolean).join(', ')} : ${[say(verse), ...others].join(' ')}`,
    accessibilityState: { selected: isChosen },
  };
}

/** Verset sur sa ligne, qui se choisit : son numéro rouge, son texte, la seconde Bible dessous, sa note en marge. */
export const VerseLine = memo(function VerseLine(props: VerseLineProps) {
  const {
    verse,
    language,
    seconds = [],
    secondLanguage = 'fr',
    isChosen,
    color,
    hasNote,
    places,
    onToggle,
    onComment,
  } = props;
  const { name: theme, colors } = useAppTheme();
  const { size } = usePrayerMetrics();
  const look = `${theme} ${color !== null}`;
  const paint = (runs: readonly PrayerRun[]): readonly PrayerRun[] =>
    color === null ? runs : runs.map((run) => ({ ...run, tone: pickInkOnWash(run.tone, theme) }));
  return (
    <Touchable
      {...describeVerse(props)}
      onPress={() => onToggle(verse.number)}
      onLayout={({ nativeEvent }) => {
        places.placeVerses(verse.number, [[verse.number, 0]]);
        places.placeBlock(verse.number, nativeEvent.layout.y);
      }}
      style={[
        styles.verse,
        { paddingVertical: size * VERSE_GAP },
        color !== null && { backgroundColor: describeWash(color, theme) },
      ]}
    >
      {/* Repeint à sa place, un texte se coupe à sa boîte : une vue neuve (voir `AppText`). */}
      <RunText
        key={`${look} ${isChosen}`}
        runs={paint(buildVerseRuns(verse, language))}
        style={isChosen ? describeChosen(colors) : undefined}
      />
      {seconds.map((second) => (
        <View key={second.number} style={styles.second}>
          <RunText
            key={look}
            base={SECOND_STYLE}
            runs={paint(
              second.number === verse.number
                ? buildAnswerRuns(second, secondLanguage)
                : buildVerseRuns(second, secondLanguage, SECOND_STYLE),
            )}
          />
        </View>
      ))}
      {onComment !== undefined && (
        <Touchable
          accessibilityLabel={`Commentaire du verset ${verse.number}`}
          onPress={() => onComment(verse.number)}
          style={styles.comment}
        >
          <Icon name="note" size={COMMENT_ICON_SIZE} color={colors.rubric} />
        </Touchable>
      )}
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
  second: { paddingTop: SPACE[1] },
  comment: { position: 'absolute', top: 0, right: -SPACE[4], alignItems: 'center' },
  note: { position: 'absolute', top: SPACE[2], right: -(NOTE_ICON_SIZE + 1) },
});
