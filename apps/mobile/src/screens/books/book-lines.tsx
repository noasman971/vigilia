import type { BookLine, WrittenReference } from '@vigilia/content-schema';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAccessibilityFlag } from '../../accessibility/use-accessibility-flag';
import type { TextSpan } from '../../books/book-passages';
import type { LinePlaces } from '../../books/line-places';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { resolvePrayerSize } from '../../prayer-text/prayer-size';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { BookLineView } from './book-line';
import type { BookHighlight, BookNote } from './book-notes';

const SIDE = SPACE[6];
/** Ligne la plus longue, en lettres (`em`) : au-delà, l'œil perd la ligne suivante. */
const LONGEST_LINE = 30;

const NO_WORDS: readonly string[] = [];
const NONE: readonly never[] = [];

type BookLinesProps = {
  readonly lines: readonly BookLine[];
  /** Alinéas à montrer, depuis le premier : dans un long chapitre, le reste suit. */
  readonly shownCount?: number;
  readonly places: LinePlaces;
  /** Alinéa trouvé par une recherche, et ses mots, à marquer. */
  readonly found?: { readonly line: number; readonly words: readonly string[] } | null;
  /** Clés des phrases choisies (`formatSpan`). */
  readonly chosen: ReadonlySet<string>;
  readonly highlights: readonly BookHighlight[];
  readonly notes: readonly BookNote[];
  readonly onToggle: (sentence: TextSpan) => void;
  /** Références à la Bible écrites dans ce chapitre. */
  readonly references: readonly WrittenReference[];
  readonly onOpenLink: (link: WrittenReference) => void;
  /** Clé de la phrase que la voix lit. */
  readonly read?: string | null;
};

/** Range par alinéa : un surlignage nouveau ne refait que le sien. */
function groupByLine<Span extends TextSpan>(spans: readonly Span[]): ReadonlyMap<number, readonly Span[]> {
  const lines = new Map<number, Span[]>();
  for (const span of spans) lines.set(span.line, [...(lines.get(span.line) ?? []), span]);
  return lines;
}

function groupReferences(
  references: readonly WrittenReference[],
): ReadonlyMap<number, readonly WrittenReference[]> {
  const lines = new Map<number, WrittenReference[]>();
  for (const reference of references) {
    lines.set(reference[0], [...(lines.get(reference[0]) ?? []), reference]);
  }
  return lines;
}

/** Texte d'un chapitre : la taille du réglage, et des lignes jamais trop longues. */
export function BookLines(props: BookLinesProps) {
  const { lines, shownCount, places, found = null, chosen, highlights, notes, onToggle } = props;
  const { references, onOpenLink, read = null } = props;
  const { settings } = useSettings();
  const { shape } = useAppTheme();
  const isSpoken = useAccessibilityFlag('screenReaderChanged', false);
  const painted = useMemo(() => groupByLine(highlights), [highlights]);
  const noted = useMemo(() => groupByLine(notes.flatMap(({ spans }) => spans)), [notes]);
  const linked = useMemo(() => groupReferences(references), [references]);
  const longest = resolvePrayerSize(shape, settings.prayerSize) * LONGEST_LINE;
  const width = Math.min(shape.width - 2 * SIDE, longest);
  const listChosen = (line: number) => [...chosen].filter((key) => key.startsWith(`${line}.`)).join();
  return (
    <PrayerMetricsProvider columnWidth={width} marginIn={SIDE}>
      <View
        testID="book-lines"
        onLayout={({ nativeEvent }) => places.placeList(nativeEvent.layout.y)}
        style={[styles.column, { width }]}
      >
        {lines.slice(0, shownCount).map((line, index) => (
          <BookLineView
            key={index}
            {...{ line, index, places, isSpoken, onToggle, onOpenLink }}
            links={linked.get(index) ?? NONE}
            words={found?.line === index ? found.words : NO_WORDS}
            chosen={listChosen(index)}
            read={read?.startsWith(`${index}.`) === true ? read : null}
            highlights={painted.get(index) ?? NONE}
            noted={noted.get(index) ?? NONE}
          />
        ))}
      </View>
    </PrayerMetricsProvider>
  );
}

const styles = StyleSheet.create({ column: { alignSelf: 'center', paddingBottom: SPACE[5] } });
