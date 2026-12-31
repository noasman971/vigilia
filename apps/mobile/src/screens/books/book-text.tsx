import type { WrittenReference } from '@vigilia/content-schema';
import { useState } from 'react';
import { StyleSheet, Text, View, type TextLayoutEvent, type TextStyle } from 'react-native';
import type { TextSpan } from '../../books/book-passages';
import { formatSpan } from '../../books/book-passages';
import { findScreenLine, type LinePiece } from '../../books/line-pieces';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { toStyleSize } from '../../prayer-text/prayer-size';
import { createRunStyle } from '../../prayer-text/run-text';
import { RUN_STYLES } from '../../prayer-text/runs';
import { describeRead } from '../../theme/read-mark';
import { useAppTheme } from '../../theme/app-theme';
import { Icon } from '../../ui/icon';
import type { HighlightColor } from '../bible/bible-notes';
import { describeWash, pickInkOnWash } from '../bible/highlight-paint';
import { describeChosen, NOTE_ICON_SIZE } from '../bible/verse-line';

export type BookPiece = LinePiece<HighlightColor>;

type BookTextProps = {
  readonly pieces: readonly BookPiece[];
  /** Clés des phrases choisies (`formatSpan`). */
  readonly chosen: ReadonlySet<string>;
  /** Places où commence un passage noté : une plume se met en marge. */
  readonly noted?: readonly number[];
  /** Clé de la phrase que la voix lit. */
  readonly read?: string | null;
  /** Sans lui, rien ne se touche. */
  readonly onToggle?: (sentence: TextSpan) => void;
  readonly onOpenLink?: (link: WrittenReference) => void;
  readonly style?: TextStyle;
};

const NO_PLACES: readonly number[] = [];

/**
 * Alinéa d'un livre. Chaque phrase se choisit ; une référence à la Bible s'ouvre ; un mot cherché porte le souligné d'une phrase choisie. `suppressHighlighting` : sans
 * lui, iOS couvre de gris le texte sous le doigt.
 */
export function BookText({
  pieces,
  chosen,
  noted = NO_PLACES,
  read = null,
  onToggle,
  onOpenLink,
  style,
}: BookTextProps) {
  const metrics = usePrayerMetrics();
  const { colors } = useAppTheme();
  const [tops, setTops] = useState<readonly number[]>([]);
  const place = ({ nativeEvent: { lines } }: TextLayoutEvent) => {
    const lengths = lines.map(({ text }) => text.length);
    setTops([...new Set(noted.map((start) => lines[findScreenLine(start, lengths)]?.y ?? 0))]);
  };
  return (
    <View>
      <Text
        textBreakStrategy="simple"
        allowFontScaling={false}
        android_hyphenationFrequency="none"
        onTextLayout={noted.length === 0 ? undefined : place}
        style={[
          styles.text,
          createRunStyle(RUN_STYLES.text, metrics, colors),
          { lineHeight: toStyleSize(metrics.lineHeight, metrics) },
          style,
        ]}
      >
        {pieces.map((piece, index) => (
          <Piece key={index} {...{ piece, chosen, read, onToggle, onOpenLink }} />
        ))}
      </Text>
      {noted.length > 0 &&
        tops.map((top) => (
          <View key={top} pointerEvents="none" style={[styles.note, { top: top + metrics.size * 0.3 }]}>
            <Icon name="pen" size={NOTE_ICON_SIZE} color={colors.rubric} />
          </View>
        ))}
    </View>
  );
}

type PieceProps = Pick<BookTextProps, 'chosen' | 'read' | 'onToggle' | 'onOpenLink'> & {
  readonly piece: BookPiece;
};

/** Ce qu'un appui fait : ouvrir la référence, sinon choisir la phrase. */
function selectPress({ piece: { sentence, link }, onToggle, onOpenLink }: PieceProps) {
  if (link !== null && onOpenLink !== undefined) return () => onOpenLink(link);
  return sentence === null || onToggle === undefined ? undefined : () => onToggle(sentence);
}

function Piece(props: PieceProps) {
  const {
    piece: { run, sentence, color },
    chosen,
    read,
  } = props;
  const metrics = usePrayerMetrics();
  const { name: theme, colors } = useAppTheme();
  const key = sentence === null ? null : formatSpan(sentence);
  const isChosen = key !== null && chosen.has(key);
  const isRead = key !== null && key === read;
  const tone = color === null ? run.tone : pickInkOnWash(run.tone, theme);
  return (
    <Text
      allowFontScaling={false}
      suppressHighlighting
      onPress={selectPress(props)}
      style={[
        createRunStyle({ ...run, tone }, metrics, colors),
        (isChosen || run.isFound === true) && describeChosen(colors),
        color !== null && { backgroundColor: describeWash(color, theme) },
        isRead && describeRead(colors, run.tone),
      ]}
    >
      {run.text}
    </Text>
  );
}

const styles = StyleSheet.create({
  // React Native coupe un texte à sa boîte : les accents et les hastes dépassent un interligne serré.
  text: { includeFontPadding: false, overflow: 'visible' },
  note: { position: 'absolute', right: -(NOTE_ICON_SIZE + 4) },
});
