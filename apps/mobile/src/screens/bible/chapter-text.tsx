import { useCallback, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAccessibilityFlag } from '../../accessibility/use-accessibility-flag';
import { PrayerMetricsProvider, usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { resolvePrayerSize } from '../../prayer-text/prayer-size';
import { RunText } from '../../prayer-text/run-text';
import { useSettings } from '../../preferences/settings-context';
import { FIRST_BLOCKS } from '../../reading/use-staged-page';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Entrance, type EntranceFrom } from '../../ui/entrance';
import type { HighlightColor, VerseLayout } from './bible-notes';
import { ChapterFlow } from './chapter-flow';
import type { Opening } from './opening';
import { nameChapterAlone } from './reference';
import type { Reading, ReadVerse } from './shelf';
import type { ChapterComments } from './use-chapter-comments';
import { groupAnswers, listParagraphs } from './verse-groups';
import { VerseLine } from './verse-line';
import type { VersePlaces } from './verse-places';
import { buildVerseRuns, SECOND_STYLE } from './verse-runs';

/** Blanc de chaque côté du texte ; le signe d'une note y tient. */
const SIDE = SPACE[6];
/** Ligne la plus longue, en lettres (`em`) : au-delà, l'œil perd la ligne suivante. */
const LONGEST_LINE = 30;
/** Seconde Bible : les mêmes versets, ou ses chapitres entiers sous le texte. */
export type SecondText = {
  readonly reading: Reading;
  /** Chapitres qui répondent à celui qu'on lit. */
  readonly chapters: readonly number[];
  readonly isVerseByVerse: boolean;
};

type TextColumnProps = {
  readonly onPlace?: (top: number) => void;
  readonly entrance?: EntranceFrom | null;
  readonly children: ReactNode;
};

/** Colonne du texte : la taille du réglage, et des lignes jamais trop longues. */
function TextColumn({ onPlace, entrance = null, children }: TextColumnProps) {
  const { settings } = useSettings();
  const { shape } = useAppTheme();
  const longest = resolvePrayerSize(shape, settings.prayerSize) * LONGEST_LINE;
  const width = Math.min(shape.width - 2 * SIDE, longest);
  return (
    <PrayerMetricsProvider columnWidth={width} marginIn={SIDE}>
      <Entrance
        from={entrance}
        onLayout={({ nativeEvent }) => onPlace?.(nativeEvent.layout.y)}
        style={[styles.column, { width }]}
      >
        {children}
      </Entrance>
    </PrayerMetricsProvider>
  );
}

type ChapterTextProps = {
  readonly opening: Opening;
  readonly verses: readonly ReadVerse[];
  readonly second: SecondText | null;
  readonly layout: VerseLayout;
  /** Faux : le haut de la page seulement, le reste suit. */
  readonly isWhole: boolean;
  readonly chosen: ReadonlySet<number>;
  readonly colors: ReadonlyMap<number, HighlightColor>;
  readonly noted: ReadonlySet<number>;
  readonly places: VersePlaces;
  /** Commentaires du chapitre : une bulle suit chaque passage expliqué. */
  readonly comments: ChapterComments;
  readonly onComment: (verse: number) => void;
  /** Verset que la voix lit. */
  readonly readVerse: number | null;
  readonly onChoose: (edit: (chosen: ReadonlySet<number>) => ReadonlySet<number>) => void;
  readonly entrance?: EntranceFrom | null;
};

function toggleVerse(chosen: ReadonlySet<number>, verse: number): ReadonlySet<number> {
  const next = new Set(chosen);
  if (!next.delete(verse)) next.add(verse);
  return next;
}

/** Versets d'un chapitre. */
export function ChapterText(props: ChapterTextProps) {
  const { opening, verses, second, layout, isWhole, places, onChoose } = props;
  // Un verset au milieu d'un alinéa ne se touche pas avec un lecteur d'écran : chacun a alors sa ligne.
  const isSpoken = useAccessibilityFlag('screenReaderChanged', false);
  const aligned = second !== null && second.isVerseByVerse ? second : null;
  const paragraphs = isSpoken || aligned !== null ? null : listParagraphs(opening.book.id, verses, layout);
  const toggle = useCallback((verse: number) => onChoose((chosen) => toggleVerse(chosen, verse)), [onChoose]);
  const lastShown = isWhole ? Infinity : (verses[FIRST_BLOCKS - 1]?.number ?? Infinity);
  return (
    <TextColumn onPlace={places.placeList} entrance={props.entrance}>
      {paragraphs === null ? (
        <VerseLines {...props} aligned={aligned} lastShown={lastShown} onToggle={toggle} />
      ) : (
        paragraphs
          .filter(([first]) => first !== undefined && first.number <= lastShown)
          .map((paragraph, index) => (
            <ChapterFlow
              key={paragraph[0]?.number}
              verses={paragraph}
              isFirst={index === 0}
              commented={props.comments.verses}
              marks={props.comments.marks}
              onComment={props.onComment}
              language={opening.reading.bible.language}
              chosen={props.chosen}
              colors={props.colors}
              noted={props.noted}
              places={places}
              readVerse={props.readVerse}
              onToggle={toggle}
            />
          ))
      )}
    </TextColumn>
  );
}

type VerseLinesProps = ChapterTextProps & {
  readonly aligned: SecondText | null;
  readonly lastShown: number;
  readonly onToggle: (verse: number) => void;
};

const NO_VERSES: readonly ReadVerse[] = [];

function VerseLines(props: VerseLinesProps) {
  const { opening, verses, aligned, lastShown, chosen, colors, noted, places, onToggle } = props;
  const [chapter] = aligned?.chapters ?? [];
  const others =
    aligned === null || chapter === undefined
      ? NO_VERSES
      : aligned.reading.readChapter(opening.book.id, chapter);
  // Les mêmes tableaux à chaque rendu : un verset choisi ne refait que sa ligne.
  const { before, under } = useMemo(() => groupAnswers(verses, others), [verses, others]);
  return (
    <>
      {aligned !== null &&
        before.map((verse) => <SecondVerse key={verse.number} verse={verse} reading={aligned.reading} />)}
      {verses
        .filter(({ number }) => number <= lastShown)
        .map((verse) => (
          <VerseLine
            key={verse.number}
            verse={verse}
            language={opening.reading.bible.language}
            seconds={under.get(verse.number)}
            secondLanguage={aligned?.reading.bible.language}
            isChosen={chosen.has(verse.number)}
            color={colors.get(verse.number) ?? null}
            hasNote={noted.has(verse.number)}
            places={places}
            isRead={verse.number === props.readVerse}
            onToggle={onToggle}
            mark={props.comments.marks.get(verse.number)}
            onComment={props.onComment}
          />
        ))}
    </>
  );
}

/** Seconde Bible entière, sous la première : leurs versets ne se répondent pas un à un. */
export function SecondChapters({
  opening,
  second,
}: {
  readonly opening: Opening;
  readonly second: SecondText;
}) {
  const { reading, chapters } = second;
  return (
    <TextColumn>
      {chapters.map((chapter) => (
        <View key={chapter} style={styles.second}>
          <AppText type="label" heading tone="inkSoft">
            {`${reading.bible.name}, ${nameChapterAlone(opening.book, chapter).toLowerCase()}`}
          </AppText>
          {reading.readChapter(opening.book.id, chapter).map((verse) => (
            <SecondVerse key={verse.number} verse={verse} reading={reading} />
          ))}
        </View>
      ))}
    </TextColumn>
  );
}

/** Verset de la seconde Bible sur sa ligne, avec son numéro. */
function SecondVerse({ verse, reading }: { readonly verse: ReadVerse; readonly reading: Reading }) {
  const { name: theme } = useAppTheme();
  const { size } = usePrayerMetrics();
  const runs = buildVerseRuns(verse, reading.bible.language, SECOND_STYLE);
  return (
    <View style={{ paddingBottom: size * 0.3 }}>
      <RunText key={theme} base={SECOND_STYLE} runs={runs} />
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'center', paddingBottom: SPACE[5] },
  second: { gap: SPACE[1], paddingBottom: SPACE[4] },
});
