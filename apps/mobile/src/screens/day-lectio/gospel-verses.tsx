import { useCallback, useMemo } from 'react';
import type { DayMeditation } from '@vigilia/content-schema';
import { useAccessibilityFlag } from '../../accessibility/use-accessibility-flag';
import { DAY_LECTIO_BIBLE } from '../../companion/day-meditations';
import { toggleDayVerse, type KeptVerse } from '../../companion/diary';
import { changeDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';
import type { BookId } from '../../library/library-types';
import type { HighlightColor } from '../bible/bible-notes';
import { ChapterFlow } from '../bible/chapter-flow';
import { splitFlow } from '../bible/chapter-flow-runs';
import { TextColumn } from '../bible/chapter-text';
import { VerseLine } from '../bible/verse-line';
import { createVersePlaces } from '../bible/verse-places';
import { readKeptVerse, writeKeptVerse } from '../lectio/lectio-words';

const NONE: ReadonlySet<number> = new Set();
const noComment = () => undefined;

type GospelVersesProps = {
  readonly date: string;
  readonly gospel: DayMeditation['gospel'];
  readonly kept: readonly KeptVerse[];
};

/** L'évangile du jour, dans la Bible Fillion : le verset touché se garde pour la prière. */
export function GospelVerses({ date, gospel: { book, ranges }, kept }: GospelVersesProps) {
  return ranges.map((range, index) => (
    <VerseRangeText
      key={`${range.chapter} ${range.first}`}
      {...{ date, book, kept, ...range }}
      isFirst={index === 0}
    />
  ));
}

type VerseRangeTextProps = {
  readonly date: string;
  readonly book: BookId;
  readonly chapter: number;
  readonly first: number;
  readonly last: number;
  readonly kept: readonly KeptVerse[];
  readonly isFirst: boolean;
};

function VerseRangeText({ date, book, chapter, first, last, kept, isFirst }: VerseRangeTextProps) {
  const library = useLibrary();
  // Un verset au milieu d'un alinéa ne se touche pas avec un lecteur d'écran : chacun a alors sa ligne.
  const isSpoken = useAccessibilityFlag('screenReaderChanged', false);
  const verses = useMemo(
    () =>
      (library?.readChapter(DAY_LECTIO_BIBLE, book, chapter) ?? []).filter(
        ({ number }) => number >= first && number <= last,
      ),
    [library, book, chapter, first, last],
  );
  const blocks = useMemo(() => splitFlow(verses), [verses]);
  const places = useMemo(() => createVersePlaces(null), []);
  const colors = new Map<number, HighlightColor>(
    kept
      .map(readKeptVerse)
      .filter((verse) => verse.book === book && verse.chapter === chapter)
      .map(({ verse }) => [verse, 'gold']),
  );
  const toggle = useCallback(
    (verse: number) =>
      void changeDiary((diary) => toggleDayVerse(diary, date, writeKeptVerse(book, chapter, verse))),
    [date, book, chapter],
  );
  const shared = { language: 'fr', onToggle: toggle, onComment: noComment } as const;
  return (
    <TextColumn>
      {isSpoken
        ? verses.map((verse) => (
            <VerseLine
              key={verse.number}
              {...shared}
              verse={verse}
              isChosen={colors.has(verse.number)}
              color={colors.get(verse.number) ?? null}
              hasNote={false}
              places={places}
            />
          ))
        : blocks.map((block, index) => (
            <ChapterFlow
              key={block[0]?.number}
              {...shared}
              verses={block}
              isFirst={isFirst && index === 0}
              opensPassage
              commented={NONE}
              chosen={NONE}
              colors={colors}
              noted={NONE}
            />
          ))}
    </TextColumn>
  );
}
