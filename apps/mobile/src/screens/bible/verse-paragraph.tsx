import { Fragment, memo, useState } from 'react';
import { StyleSheet, Text, View, type TextLayoutEvent, type TextStyle } from 'react-native';
import type { Bible } from '../../library/library-types';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { toStyleSize } from '../../prayer-text/prayer-size';
import { useAppTheme } from '../../theme/app-theme';
import { FONT } from '../../theme/typography';
import { Icon } from '../../ui/icon';
import type { HighlightColor } from './bible-notes';
import { describeWash, pickInkOnWash } from './highlight-paint';
import type { ReadVerse } from './shelf';
import { describeChosen, NOTE_ICON_SIZE } from './verse-line';
import type { VersePlaces, VerseTop } from './verse-places';
import { showText } from './verse-runs';

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const NUMBER_RATIO = 0.74;
/** Blanc sous un alinéa, en part du corps. */
const PARAGRAPH_GAP = 0.55;

type VerseParagraphProps = {
  readonly verses: readonly ReadVerse[];
  readonly language: Bible['language'];
  readonly chosen: ReadonlySet<number>;
  readonly colors: ReadonlyMap<number, HighlightColor>;
  readonly noted: ReadonlySet<number>;
  readonly places: VersePlaces;
  readonly onToggle: (verse: number) => void;
};

/** Aspect des versets d'un alinéa : il ne se refait que si l'un d'eux change. */
const describeLook = ({ verses, chosen, colors, noted }: VerseParagraphProps): string =>
  verses
    .map(
      ({ number }) => `${chosen.has(number) ? 1 : 0}${colors.get(number) ?? ''}${noted.has(number) ? 1 : 0}`,
    )
    .join(',');

const isSameParagraph = (one: VerseParagraphProps, other: VerseParagraphProps): boolean =>
  one.verses === other.verses &&
  one.language === other.language &&
  one.places === other.places &&
  one.onToggle === other.onToggle &&
  describeLook(one) === describeLook(other);

const writeNumber = ({ number }: ReadVerse): string => `${number}${NO_BREAK_SPACE}`;

/** Haut de la ligne où commence chaque verset, d'après les lignes que le téléphone a posées. */
function listVerseTops(
  verses: readonly ReadVerse[],
  language: Bible['language'],
  lines: TextLayoutEvent['nativeEvent']['lines'],
): readonly VerseTop[] {
  const tops: VerseTop[] = [];
  let start = 0;
  let line = 0;
  let lineEnd = lines[0]?.text.length ?? 0;
  for (const verse of verses) {
    while (start >= lineEnd && line < lines.length - 1) {
      line += 1;
      lineEnd += lines[line]?.text.length ?? 0;
    }
    tops.push([verse.number, lines[line]?.y ?? 0]);
    start += writeNumber(verse).length + showText(verse.text, language).length + 1;
  }
  return tops;
}

/** Alinéa : ses versets à la suite, chacun se choisit. */
export const VerseParagraph = memo(function VerseParagraph(props: VerseParagraphProps) {
  const { verses, language, chosen, colors: washes, noted, places, onToggle } = props;
  const { name: theme, colors } = useAppTheme();
  const metrics = usePrayerMetrics();
  const [tops, setTops] = useState<readonly VerseTop[]>([]);
  const key = verses[0]?.number ?? 0;
  const text: TextStyle = {
    color: colors.ink,
    fontFamily: FONT.text,
    fontSize: toStyleSize(metrics.size, metrics),
    lineHeight: toStyleSize(metrics.lineHeight, metrics),
    fontVariant: ['oldstyle-nums'],
  };
  const digits: TextStyle = {
    fontSize: toStyleSize(metrics.size * NUMBER_RATIO, metrics),
  };
  const describeVerse = (number: number): TextStyle => {
    const color = washes.get(number);
    return {
      ...(chosen.has(number) && describeChosen(colors)),
      ...(color !== undefined && { backgroundColor: describeWash(color, theme) }),
    };
  };
  return (
    <View
      onLayout={({ nativeEvent }) => places.placeBlock(key, nativeEvent.layout.y)}
      style={{ paddingBottom: metrics.size * PARAGRAPH_GAP }}
    >
      {/* Une vue neuve quand son aspect change : repeint à sa place, un texte se coupe à sa boîte (voir `AppText`). */}
      <Text
        key={`${theme} ${describeLook(props)}`}
        allowFontScaling={false}
        android_hyphenationFrequency="none"
        textBreakStrategy="simple"
        onTextLayout={({ nativeEvent }) => {
          const measured = listVerseTops(verses, language, nativeEvent.lines);
          places.placeVerses(key, measured);
          if (verses.some(({ number }) => noted.has(number))) setTops(measured);
        }}
        style={[styles.text, text]}
      >
        {verses.map((verse) => (
          <Fragment key={verse.number}>
            <Text
              allowFontScaling={false}
              onPress={() => onToggle(verse.number)}
              style={describeVerse(verse.number)}
            >
              <Text
                allowFontScaling={false}
                style={[
                  digits,
                  { color: colors[washes.has(verse.number) ? pickInkOnWash('rubric', theme) : 'rubric'] },
                ]}
              >
                {writeNumber(verse)}
              </Text>
              {showText(verse.text, language)}
            </Text>{' '}
          </Fragment>
        ))}
      </Text>
      {tops.map(([verse, top]) =>
        noted.has(verse) ? (
          <View key={verse} pointerEvents="none" style={[styles.note, { top: top + metrics.size * 0.3 }]}>
            <Icon name="note" size={NOTE_ICON_SIZE} color={colors.rubric} />
          </View>
        ) : null,
      )}
    </View>
  );
}, isSameParagraph);

const styles = StyleSheet.create({
  // React Native coupe un texte à sa boîte : les accents et les hastes dépassent un interligne serré.
  text: { includeFontPadding: false, overflow: 'visible' },
  note: { position: 'absolute', right: -(NOTE_ICON_SIZE + 4) },
});
