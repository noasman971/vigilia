import { memo, useState } from 'react';
import { StyleSheet, Text, View, type TextLayoutEvent, type TextStyle } from 'react-native';
import type { Bible } from '../../library/library-types';
import { useFollowedVerse } from '../../listening/read-aloud-context';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { toStyleSize } from '../../prayer-text/prayer-size';
import { useHeadFit } from '../../prayer-text/use-head-fit';
import { layoutDropCap } from '../../prayer-text/zoned-layout';
import { describeRead } from '../../theme/read-mark';
import { useAppTheme } from '../../theme/app-theme';
import { FONT } from '../../theme/typography';
import { Icon } from '../../ui/icon';
import type { HighlightColor } from './bible-notes';
import { buildFlowRuns, dropFirstLetter, listLineStarts, type FlowRun } from './chapter-flow-runs';
import { CommentBubble } from './comment-icons';
import type { CommentMark } from './comment-marks';
import { describeWash, pickInkOnWash } from './highlight-paint';
import type { ReadVerse } from './shelf';
import { describeChosen, NOTE_ICON_SIZE } from './verse-line';
import type { VersePlaces, VerseTop } from './verse-places';

const CAP_LINES = 2;
/** Réserve à droite d'une ligne calculée (`zoned-text.tsx`). */
const LINE_SLACK = 8;

export type FlowLook = {
  readonly chosen: ReadonlySet<number>;
  readonly colors: ReadonlyMap<number, HighlightColor>;
  readonly noted: ReadonlySet<number>;
};

type ChapterFlowProps = FlowLook & {
  readonly verses: readonly ReadVerse[];
  readonly language: Bible['language'];
  /** Versets que suit une bulle de commentaire. */
  readonly commented: ReadonlySet<number>;
  /** Ce que chaque bulle ouvre, et son nombre de citations. Sans elles, chaque bulle ne parle que de son verset. */
  readonly marks?: ReadonlyMap<number, CommentMark>;
  /** Vrai : le bloc ouvre le chapitre, avec une lettrine. */
  readonly isFirst: boolean;
  readonly places?: VersePlaces;
  /** Verset que la voix lit. */
  readonly readVerse?: number | null;
  readonly onToggle: (verse: number) => void;
  readonly onComment: (verse: number) => void;
};

const describeLook = ({ verses, chosen, colors, noted }: ChapterFlowProps): string =>
  verses
    .map(
      ({ number }) => `${chosen.has(number) ? 1 : 0}${colors.get(number) ?? ''}${noted.has(number) ? 1 : 0}`,
    )
    .join(',');

/** Verset lu, s'il est dans ce bloc. */
const findReadHere = ({ verses, readVerse = null }: ChapterFlowProps): number | null =>
  verses.some(({ number }) => number === readVerse) ? readVerse : null;

const countSigns = (verses: readonly ReadVerse[]): number =>
  verses.reduce((sum, { text }) => sum + text.length, 0);

/** Où commence un verset, en part du bloc ; 0 s'il n'y est pas. */
const measurePart = (verses: readonly ReadVerse[], verse: number | null): number =>
  verse === null ? 0 : countSigns(verses.filter(({ number }) => number < verse)) / countSigns(verses);

const isSameFlow = (one: ChapterFlowProps, other: ChapterFlowProps): boolean =>
  one.verses === other.verses &&
  one.language === other.language &&
  one.commented === other.commented &&
  one.marks === other.marks &&
  one.onToggle === other.onToggle &&
  one.onComment === other.onComment &&
  findReadHere(one) === findReadHere(other) &&
  describeLook(one) === describeLook(other);

/** Versets à la suite ; chacun se choisit, et sa bulle ouvre le commentaire. */
export const ChapterFlow = memo(function ChapterFlow(props: ChapterFlowProps) {
  const { verses, language, commented, marks, isFirst, places, noted } = props;
  const metrics = usePrayerMetrics();
  const { name: theme, colors } = useAppTheme();
  const { fit, hasGivenUp, checkHeadLine } = useHeadFit();
  const [tops, setTops] = useState<readonly VerseTop[]>([]);
  const readHere = findReadHere(props);
  const { view, noteTops } = useFollowedVerse(readHere, measurePart(verses, readHere));
  const key = verses[0]?.number ?? 0;
  const capped = isFirst && key === 1 && metrics.scale !== 'huge' && !hasGivenUp;
  const withCap = buildFlowRuns(verses, language, commented, true, marks);
  const layout = capped ? layoutDropCap(withCap, CAP_LINES, metrics, fit, dropFirstLetter) : null;
  const heads = (layout?.headLines ?? []).map((line) => ({ ...line, runs: line.runs as readonly FlowRun[] }));
  const tail =
    layout === null
      ? buildFlowRuns(verses, language, commented, false, marks)
      : (layout.tail as readonly FlowRun[]);
  const look = `${theme} ${readHere} ${describeLook(props)}`;

  const place = ({ nativeEvent }: TextLayoutEvent) => {
    const { lines } = nativeEvent;
    const headTop = heads.length * metrics.lineHeight;
    const inHeads = heads.flatMap(({ runs }, line) =>
      [...new Set(runs.map(({ verse }) => verse))].map((verse): VerseTop => [
        verse,
        line * metrics.lineHeight,
      ]),
    );
    const inTail = listLineStarts(
      tail,
      lines.map(({ text }) => text.length),
    ).map(([verse, line]): VerseTop => [verse, headTop + (lines[line]?.y ?? 0)]);
    const known = new Map<number, number>();
    for (const [verse, top] of [...inHeads, ...inTail]) if (!known.has(verse)) known.set(verse, top);
    const measured = [...known];
    places?.placeVerses(key, measured);
    noteTops(measured);
    if (verses.some(({ number }) => noted.has(number))) setTops(measured);
  };
  return (
    <View ref={view} onLayout={({ nativeEvent }) => places?.placeBlock(key, nativeEvent.layout.y)}>
      {layout !== null && (
        <Text
          key={theme}
          allowFontScaling={false}
          style={[
            styles.cap,
            {
              left: layout.geometry.capLeft,
              top: layout.geometry.capTop,
              fontSize: toStyleSize(layout.geometry.capSize, metrics),
              color: colors.dropCap,
            },
          ]}
        >
          {layout.initial}
        </Text>
      )}
      {heads.map(({ x, width, runs }, index) => (
        <FlowText
          key={`${look} ${index}`}
          {...props}
          runs={runs}
          onTextLayout={checkHeadLine}
          style={{ marginLeft: x, width: width + LINE_SLACK }}
        />
      ))}
      {tail.length > 0 && <FlowText key={look} {...props} runs={tail} onTextLayout={place} />}
      {tops.map(([verse, top]) =>
        noted.has(verse) ? (
          <View key={verse} pointerEvents="none" style={[styles.note, { top: top + metrics.size * 0.3 }]}>
            <Icon name="pen" size={NOTE_ICON_SIZE} color={colors.rubric} />
          </View>
        ) : null,
      )}
    </View>
  );
}, isSameFlow);

type FlowTextProps = ChapterFlowProps & {
  readonly runs: readonly FlowRun[];
  readonly onTextLayout: (event: TextLayoutEvent) => void;
  readonly style?: TextStyle;
};

/**
 * Lignes d'un bloc : chaque morceau garde son verset, pour le toucher et pour sa couleur. `suppressHighlighting` : sans lui,
 * iOS couvre de gris le texte sous le doigt.
 */
function FlowText(props: FlowTextProps) {
  const { runs, marks, chosen, colors: washes, readVerse, onToggle, onComment, onTextLayout, style } = props;
  const { name: theme, colors } = useAppTheme();
  const metrics = usePrayerMetrics();
  const text: TextStyle = {
    color: colors.ink,
    fontFamily: FONT.text,
    fontSize: toStyleSize(metrics.size, metrics),
    lineHeight: toStyleSize(metrics.lineHeight, metrics),
    fontVariant: ['oldstyle-nums'],
  };
  const describeVerse = (verse: number): TextStyle => {
    const color = washes.get(verse);
    return {
      ...(chosen.has(verse) && describeChosen(colors)),
      ...(color !== undefined && { backgroundColor: describeWash(color, theme) }),
    };
  };
  return (
    <Text
      allowFontScaling={false}
      android_hyphenationFrequency="none"
      textBreakStrategy="simple"
      onTextLayout={onTextLayout}
      style={[styles.text, text, style]}
    >
      {runs.map(({ verse, isBubble = false, text: words, tone }, index) =>
        isBubble ? (
          <CommentBubble
            key={index}
            mark={marks?.get(verse) ?? { first: verse, last: verse, count: 0 }}
            onComment={onComment}
          />
        ) : (
          <Text
            key={index}
            allowFontScaling={false}
            suppressHighlighting
            onPress={() => onToggle(verse)}
            style={[
              { color: colors[washes.has(verse) ? pickInkOnWash(tone, theme) : tone] },
              describeVerse(verse),
              verse === readVerse && words.trim() !== '' && describeRead(colors, tone),
            ]}
          >
            {words}
          </Text>
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { includeFontPadding: false, overflow: 'visible' },
  // Sans interligne : la place calculée compte depuis la hauteur propre de la police.
  cap: { position: 'absolute', fontFamily: FONT.capital, includeFontPadding: false, overflow: 'visible' },
  note: { position: 'absolute', right: -(NOTE_ICON_SIZE + 4) },
});
