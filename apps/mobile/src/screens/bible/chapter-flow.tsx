import { memo, useState } from 'react';
import { StyleSheet, Text, View, type TextLayoutEvent, type TextStyle } from 'react-native';
import type { Bible } from '../../library/library-types';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { toStyleSize } from '../../prayer-text/prayer-size';
import { LETTER_FAMILIES } from '../../prayer-text/letter-faces';
import { RunText } from '../../prayer-text/run-text';
import { RUN_STYLES } from '../../prayer-text/runs';
import { useHeadFit } from '../../prayer-text/use-head-fit';
import { layoutDropCap } from '../../prayer-text/zoned-layout';
import { useAppTheme } from '../../theme/app-theme';
import { FONT } from '../../theme/typography';
import { Icon } from '../../ui/icon';
import type { HighlightColor } from './bible-notes';
import { buildFlowRuns, dropFirstLetter, listLineStarts, type FlowRun } from './chapter-flow-runs';
import { describeWash, pickInkOnWash } from './highlight-paint';
import type { ReadVerse } from './shelf';
import { describeChosen, NOTE_ICON_SIZE } from './verse-line';
import type { VersePlaces, VerseTop } from './verse-places';

const CAP_LINES = 2;
/** Réserve à droite d'une ligne calculée (`zoned-text.tsx`). */
const LINE_SLACK = 8;
const BUBBLE = { icon: 17, room: 26 } as const;

export type FlowLook = {
  readonly chosen: ReadonlySet<number>;
  readonly colors: ReadonlyMap<number, HighlightColor>;
  readonly noted: ReadonlySet<number>;
};

type ChapterFlowProps = FlowLook & {
  readonly verses: readonly ReadVerse[];
  readonly language: Bible['language'];
  /** Versets qui ont un commentaire. */
  readonly commented: ReadonlySet<number>;
  /** Vrai : le bloc ouvre le chapitre, avec une lettrine. */
  readonly isFirst: boolean;
  readonly places?: VersePlaces;
  readonly onToggle: (verse: number) => void;
  readonly onComment: (verse: number) => void;
};

const describeLook = ({ verses, chosen, colors, noted }: ChapterFlowProps): string =>
  verses
    .map(
      ({ number }) => `${chosen.has(number) ? 1 : 0}${colors.get(number) ?? ''}${noted.has(number) ? 1 : 0}`,
    )
    .join(',');

const isSameFlow = (one: ChapterFlowProps, other: ChapterFlowProps): boolean =>
  one.verses === other.verses &&
  one.language === other.language &&
  one.commented === other.commented &&
  one.onToggle === other.onToggle &&
  one.onComment === other.onComment &&
  describeLook(one) === describeLook(other);

/** Versets à la suite ; chacun se choisit, et sa bulle ouvre le commentaire. */
export const ChapterFlow = memo(function ChapterFlow(props: ChapterFlowProps) {
  const { verses, language, commented, isFirst, places, noted } = props;
  const metrics = usePrayerMetrics();
  const { name: theme, colors } = useAppTheme();
  const { fit, hasGivenUp, checkHeadLine } = useHeadFit();
  const [tops, setTops] = useState<readonly VerseTop[]>([]);
  const key = verses[0]?.number ?? 0;
  const capped = isFirst && key === 1 && metrics.scale !== 'huge' && !hasGivenUp;
  const withCap = buildFlowRuns(verses, language, commented, true);
  const layout = capped ? layoutDropCap(withCap, CAP_LINES, metrics, fit, dropFirstLetter) : null;
  const heads = (layout?.headLines ?? []).map((line) => ({ ...line, runs: line.runs as readonly FlowRun[] }));
  const tail =
    layout === null ? buildFlowRuns(verses, language, commented, false) : (layout.tail as readonly FlowRun[]);
  const look = `${theme} ${describeLook(props)}`;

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
    if (verses.some(({ number }) => noted.has(number))) setTops(measured);
  };
  return (
    <View onLayout={({ nativeEvent }) => places?.placeBlock(key, nativeEvent.layout.y)}>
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
            <Icon name="note" size={NOTE_ICON_SIZE} color={colors.rubric} />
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
function FlowText({ runs, chosen, colors: washes, onToggle, onComment, onTextLayout, style }: FlowTextProps) {
  const { name: theme, colors } = useAppTheme();
  const metrics = usePrayerMetrics();
  const text: TextStyle = {
    color: colors.ink,
    fontFamily: LETTER_FAMILIES[metrics.letter].regular,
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
      {runs.map(({ verse, isBubble = false, text: words, tone, sizeRatio = 1 }, index) =>
        isBubble ? (
          <Bubble key={index} verse={verse} onComment={onComment} />
        ) : (
          <Text
            key={index}
            allowFontScaling={false}
            suppressHighlighting
            onPress={() => onToggle(verse)}
            style={[
              { color: colors[washes.has(verse) ? pickInkOnWash(tone, theme) : tone] },
              sizeRatio !== 1 && [
                styles.raised,
                { fontSize: toStyleSize(metrics.size * sizeRatio, metrics) },
              ],
              sizeRatio === 1 && describeVerse(verse),
            ]}
          >
            {words}
          </Text>
        ),
      )}
    </Text>
  );
}

/** Bulle après un verset : une vue posée dans le texte. */
function Bubble({
  verse,
  onComment,
}: {
  readonly verse: number;
  readonly onComment: (verse: number) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Text
      accessibilityRole="button"
      accessibilityLabel={`Commentaire du verset ${verse}`}
      suppressHighlighting
      onPress={() => onComment(verse)}
    >
      <View style={styles.bubble}>
        <Icon name="note" size={BUBBLE.icon} color={colors.rubric} />
      </View>
    </Text>
  );
}

/** Texte nu à la taille du réglage, pour une citation. */
export function QuotedText({ text }: { readonly text: string }) {
  return <RunText runs={[{ ...RUN_STYLES.text, face: 'italic', text }]} />;
}

const styles = StyleSheet.create({
  text: { includeFontPadding: false, overflow: 'visible' },
  // Sans interligne : la place calculée compte depuis la hauteur propre de la police.
  cap: { position: 'absolute', fontFamily: FONT.capital, includeFontPadding: false, overflow: 'visible' },
  raised: { verticalAlign: 'top' },
  bubble: { width: BUBBLE.room, height: BUBBLE.icon, alignItems: 'center', justifyContent: 'center' },
  note: { position: 'absolute', right: -(NOTE_ICON_SIZE + 4) },
});
