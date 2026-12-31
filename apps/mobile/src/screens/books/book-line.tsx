import type { BookLine } from '@vigilia/content-schema';
import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { describeLine } from '../../books/book-line-runs';
import { formatSpan, listLineSentences, type TextSpan } from '../../books/book-passages';
import { markFoundRuns } from '../../books/book-text-runs';
import { buildLinePieces } from '../../books/line-pieces';
import type { LinePlaces } from '../../books/line-places';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { joinRuns } from '../../prayer-text/line-breaker';
import { RunText } from '../../prayer-text/run-text';
import { useAppTheme } from '../../theme/app-theme';
import { TARGET } from '../../theme/tokens';
import { Touchable } from '../../ui/touchable';
import { HIGHLIGHT_NAMES } from '../bible/highlight-paint';
import type { BookHighlight } from './book-notes';
import { BookText, type BookPiece } from './book-text';

/** Blanc après un alinéa, en part du corps. */
const GAP = 0.55;

export type BookLineProps = {
  readonly line: BookLine;
  readonly index: number;
  readonly places: LinePlaces;
  /** Mots cherchés, à marquer. */
  readonly words: readonly string[];
  /** Phrases choisies de cet alinéa, « 4.0.120,4.121.180 ». Un texte : le même d'un rendu à l'autre, l'alinéa ne se refait pas. */
  readonly chosen: string;
  readonly highlights: readonly BookHighlight[];
  readonly noted: readonly TextSpan[];
  /** Vrai avec un lecteur d'écran : chaque phrase a sa ligne, sinon elle ne s'y touche pas. */
  readonly isSpoken: boolean;
  readonly onToggle: (sentence: TextSpan) => void;
};

/** Un alinéa, une ligne au milieu, ou une phrase de Vigilia. */
export const BookLineView = memo(function BookLineView(props: BookLineProps) {
  const { line, index, places, words, chosen, highlights, noted, isSpoken, onToggle } = props;
  const { name: theme } = useAppTheme();
  const { size } = usePrayerMetrics();
  const { isCentered, runs } = describeLine(line);
  const sentences = useMemo(() => listLineSentences(line, index), [line, index]);
  const chosenKeys = useMemo(() => new Set(chosen.split(',')), [chosen]);
  const pieces = buildLinePieces(markFoundRuns(runs, words), sentences, highlights);
  const style = isCentered ? styles.centered : undefined;
  return (
    <View
      testID={`book-line-${index}`}
      onLayout={({ nativeEvent }) => places.placeLine(index, nativeEvent.layout)}
      style={{ paddingBottom: size * GAP }}
    >
      {sentences.length === 0 ? (
        <RunText key={theme} runs={runs} style={style} />
      ) : isSpoken ? (
        <SpokenSentences {...{ pieces, noted, style, onToggle }} chosen={chosenKeys} />
      ) : (
        <BookText
          // Repeint à sa place, un texte se coupe à sa boîte : une vue neuve (voir `AppText`).
          key={`${theme} ${chosen} ${highlights.map(({ id, color }) => id + color).join()}`}
          {...{ pieces, style, onToggle }}
          chosen={chosenKeys}
          noted={noted.map(({ start }) => start)}
        />
      )}
    </View>
  );
});

type SpokenSentencesProps = Pick<BookLineProps, 'noted' | 'onToggle'> & {
  readonly pieces: readonly BookPiece[];
  readonly chosen: ReadonlySet<string>;
  readonly style: { readonly textAlign: 'center' } | undefined;
};

/** Morceaux d'une même phrase, ensemble ; un numéro va avec la phrase qui le suit. */
function groupPieces(pieces: readonly BookPiece[]): readonly (readonly BookPiece[])[] {
  const groups: BookPiece[][] = [];
  for (const piece of pieces) {
    const last = groups.at(-1);
    const former = last?.at(-1)?.sentence;
    if (last !== undefined && (former === null || former === piece.sentence)) last.push(piece);
    else groups.push([piece]);
  }
  return groups;
}

/** Les phrases d'un alinéa, l'une sous l'autre, comme les versets de la Bible avec un lecteur d'écran. */
function SpokenSentences({ pieces, chosen, noted, style, onToggle }: SpokenSentencesProps) {
  return groupPieces(pieces).map((group) => {
    const { sentence = null, color = null } = group.at(-1) ?? {};
    if (sentence === null) return null;
    const hasNote = noted.some(({ start, end }) => start < sentence.end && sentence.start < end);
    const marks = [color !== null && `surligné en ${HIGHLIGHT_NAMES[color]}`, hasNote && 'avec une note'];
    const spoken = marks.filter((mark) => mark !== false).join(', ');
    const text = joinRuns(group.map(({ run }) => run));
    const key = formatSpan(sentence);
    return (
      <Touchable
        key={key}
        accessibilityLabel={spoken === '' ? text : `${spoken} : ${text}`}
        accessibilityState={{ selected: chosen.has(key) }}
        onPress={() => onToggle(sentence)}
        style={styles.sentence}
      >
        <BookText pieces={group} chosen={chosen} noted={hasNote ? [0] : undefined} style={style} />
      </Touchable>
    );
  });
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  sentence: { minHeight: TARGET.minimum },
});
