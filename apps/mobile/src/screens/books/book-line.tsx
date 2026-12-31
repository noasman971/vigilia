import type { BookLine, WrittenReference } from '@vigilia/content-schema';
import { Fragment, memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { describeLine } from '../../books/book-line-runs';
import { formatSpan, listLineSentences, readSpan, type TextSpan } from '../../books/book-passages';
import { markFoundRuns } from '../../books/book-text-runs';
import { buildLinePieces } from '../../books/line-pieces';
import type { LinePlaces } from '../../books/line-places';
import { useFollowedView } from '../../listening/read-aloud-context';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { joinRuns } from '../../prayer-text/line-breaker';
import { RunText } from '../../prayer-text/run-text';
import { useAppTheme } from '../../theme/app-theme';
import { TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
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
  /** Clé de la phrase que la voix lit, si elle est dans cet alinéa. */
  readonly read: string | null;
  /** Vrai avec un lecteur d'écran : chaque phrase a sa ligne, sinon elle ne s'y touche pas. */
  readonly isSpoken: boolean;
  readonly onToggle: (sentence: TextSpan) => void;
  /** Références à la Bible écrites dans cet alinéa. */
  readonly links: readonly WrittenReference[];
  readonly onOpenLink: (link: WrittenReference) => void;
};

/** Un alinéa, une ligne au milieu, ou une phrase de Vigilia. */
export const BookLineView = memo(function BookLineView(props: BookLineProps) {
  const { line, index, places, words, chosen, highlights, noted, isSpoken, onToggle } = props;
  const { links, onOpenLink, read } = props;
  const { name: theme } = useAppTheme();
  const { size } = usePrayerMetrics();
  const { isCentered, runs } = describeLine(line);
  const sentences = useMemo(() => listLineSentences(line, index), [line, index]);
  const chosenKeys = useMemo(() => new Set(chosen.split(',')), [chosen]);
  const pieces = buildLinePieces(markFoundRuns(runs, words), sentences, highlights, links);
  const style = isCentered ? styles.centered : undefined;
  const start = read === null ? undefined : readSpan(read)?.start;
  const view = useFollowedView(start === undefined ? null : start / joinRuns(runs).length);
  return (
    <View
      ref={view}
      testID={`book-line-${index}`}
      onLayout={({ nativeEvent }) => places.placeLine(index, nativeEvent.layout)}
      style={{ paddingBottom: size * GAP }}
    >
      {sentences.length === 0 ? (
        <RunText key={theme} runs={runs} style={style} />
      ) : isSpoken ? (
        <SpokenSentences {...{ pieces, noted, read, style, onToggle, onOpenLink }} chosen={chosenKeys} />
      ) : (
        <BookText
          // Repeint à sa place, un texte se coupe à sa boîte : une vue neuve (voir `AppText`).
          key={`${theme} ${chosen} ${read} ${highlights.map(({ id, color }) => id + color).join()}`}
          {...{ pieces, read, style, onToggle, onOpenLink }}
          chosen={chosenKeys}
          noted={noted.map(({ start }) => start)}
        />
      )}
    </View>
  );
});

type SpokenSentencesProps = Pick<BookLineProps, 'noted' | 'read' | 'onToggle' | 'onOpenLink'> & {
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
function SpokenSentences(props: SpokenSentencesProps) {
  const { pieces, chosen, noted, read, style, onToggle, onOpenLink } = props;
  return groupPieces(pieces).map((group) => {
    const { sentence = null, color = null } = group.at(-1) ?? {};
    if (sentence === null) return null;
    const hasNote = noted.some(({ start, end }) => start < sentence.end && sentence.start < end);
    const marks = [color !== null && `surligné en ${HIGHLIGHT_NAMES[color]}`, hasNote && 'avec une note'];
    const spoken = marks.filter((mark) => mark !== false).join(', ');
    const text = joinRuns(group.map(({ run }) => run));
    const key = formatSpan(sentence);
    return (
      <Fragment key={key}>
        <Touchable
          accessibilityLabel={spoken === '' ? text : `${spoken} : ${text}`}
          accessibilityState={{ selected: chosen.has(key) }}
          onPress={() => onToggle(sentence)}
          style={styles.sentence}
        >
          <BookText
            key={read === key ? 'read' : 'silent'}
            {...{ chosen, read, style }}
            pieces={group}
            noted={hasNote ? [0] : undefined}
          />
        </Touchable>
        <SpokenLinks pieces={group} onOpenLink={onOpenLink} />
      </Fragment>
    );
  });
}

/** Références d'une phrase, chacune sur sa ligne : dans la phrase, un lecteur d'écran ne les atteint pas. */
function SpokenLinks({ pieces, onOpenLink }: Pick<SpokenSentencesProps, 'pieces' | 'onOpenLink'>) {
  const links = [...new Set(pieces.map(({ link }) => link))].filter((link) => link !== null);
  return links.map((link) => {
    const text = joinRuns(pieces.filter((piece) => piece.link === link).map(({ run }) => run));
    return (
      <Touchable
        key={link[1]}
        accessibilityLabel={text}
        accessibilityHint="Ouvre ce passage dans la Bible"
        onPress={() => onOpenLink(link)}
        style={styles.sentence}
      >
        <AppText type="small" family={FONT.textItalic} tone="rubric">
          {text}
        </AppText>
      </Touchable>
    );
  });
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  sentence: { minHeight: TARGET.minimum },
});
