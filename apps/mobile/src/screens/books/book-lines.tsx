import type { BookLine } from '@vigilia/content-schema';
import { StyleSheet, View } from 'react-native';
import { describeLine } from '../../books/book-line-runs';
import { markFoundRuns } from '../../books/book-text-runs';
import type { LinePlaces } from '../../books/line-places';
import { PrayerMetricsProvider, usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { resolvePrayerSize } from '../../prayer-text/prayer-size';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { BookText } from './book-text';

const SIDE = SPACE[6];
/** Ligne la plus longue, en lettres (`em`) : au-delà, l'œil perd la ligne suivante. */
const LONGEST_LINE = 30;
/** Blanc après un alinéa, en part du corps. */
const GAP = 0.55;

const NO_WORDS: readonly string[] = [];

type BookLinesProps = {
  readonly lines: readonly BookLine[];
  readonly places: LinePlaces;
  /** Alinéa trouvé par une recherche, et ses mots, à marquer. */
  readonly found?: { readonly line: number; readonly words: readonly string[] } | null;
};

/** Texte d'un chapitre : la taille du réglage, et des lignes jamais trop longues. */
export function BookLines({ lines, places, found = null }: BookLinesProps) {
  const { settings } = useSettings();
  const { shape } = useAppTheme();
  const longest = resolvePrayerSize(shape, settings.prayerSize) * LONGEST_LINE;
  const width = Math.min(shape.width - 2 * SIDE, longest);
  return (
    <PrayerMetricsProvider columnWidth={width} marginIn={SIDE}>
      <View
        testID="book-lines"
        onLayout={({ nativeEvent }) => places.placeList(nativeEvent.layout.y)}
        style={[styles.column, { width }]}
      >
        {lines.map((line, index) => (
          <Line
            key={index}
            {...{ line, index, places }}
            words={found?.line === index ? found.words : NO_WORDS}
          />
        ))}
      </View>
    </PrayerMetricsProvider>
  );
}

type LineProps = {
  readonly line: BookLine;
  readonly index: number;
  readonly places: LinePlaces;
  readonly words: readonly string[];
};

function Line({ line, index, places, words }: LineProps) {
  const { name: theme } = useAppTheme();
  const { size } = usePrayerMetrics();
  const { isCentered, runs } = describeLine(line);
  return (
    <View
      testID={`book-line-${index}`}
      onLayout={({ nativeEvent }) => places.placeLine(index, nativeEvent.layout)}
      style={{ paddingBottom: size * GAP }}
    >
      <BookText
        key={theme}
        runs={markFoundRuns(runs, words)}
        style={isCentered ? styles.centered : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'center', paddingBottom: SPACE[5] },
  centered: { textAlign: 'center' },
});
