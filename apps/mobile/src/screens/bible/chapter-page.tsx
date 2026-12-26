import { useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BookId } from '../../library/library-types';
import type { GravureName } from '../../gravures/gravure-names';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { SHORT_PAGE_BLOCKS, useStagedPage } from '../../reading/use-staged-page';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { PageText } from '../../ui/page';
import { PictureFigure } from '../../ui/picture-cards';
import { Row, RowGroup } from '../../ui/rows';
import { Screen } from '../../ui/screen';
import { listHighlights, listNotes, type VerseLayout } from './bible-notes';
import type { SamePlaces } from './chapter-match';
import { ChapterText, SecondChapters, type SecondText } from './chapter-text';
import { ChosenVerses } from './chosen-verses';
import { LibraryNotice } from './library-notice';
import { findNeighbour, type Opening } from './opening';
import { nameChapter, nameChapterAlone, pickVerses } from './reference';
import { PSALMS } from './shelf';
import { useBibleNotes } from './use-bible-notes';
import { createVersePlaces } from './verse-places';

/** Gravure en tête d'un livre, à son premier chapitre. */
const BOOK_GRAVURES: Readonly<Record<BookId, GravureName>> = {
  ps: 'david',
  mt: 'ev-mt',
  mc: 'ev-mc',
  lc: 'ev-lc',
  jn: 'ev-jn',
};
const NO_VERSE: ReadonlySet<number> = new Set();
/** Suivi du défilement, en ms : il ne sert qu'à savoir quel verset est en haut. */
const SCROLL_THROTTLE = 64;

/** Ce que l'écran demande à la page. */
export type ChapterPageHandle = {
  /** Verset en haut de l'écran ; `null` si c'est le début du chapitre. */
  readTopVerse(): number | null;
};

type ChapterPageProps = {
  readonly ref: Ref<ChapterPageHandle>;
  readonly opening: Opening;
  readonly second: SecondText | null;
  readonly layout: VerseLayout;
  readonly samePlaces: SamePlaces;
  readonly header: ReactNode;
  readonly onOpen: (book: BookId, chapter: number) => void;
};

/** Un chapitre entier. À monter de neuf pour chaque chapitre : la page repart d'en haut, sans verset choisi. */
export function ChapterPage({ ref, header, ...props }: ChapterPageProps) {
  const { opening, second, samePlaces, onOpen } = props;
  const { reading, book, chapter } = opening;
  const { top } = useSafeAreaInsets();
  const { tabSpace } = useBottomSpace();
  const notes = useBibleNotes();
  const [chosen, setChosen] = useState(NO_VERSE);
  const verses = reading.readChapter(book.id, chapter);
  // Un verset que cette Bible n'a pas : le dernier avant lui.
  const target = verses.findLast(({ number }) => number <= (opening.verse ?? 0))?.number ?? null;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [places] = useState(() => createVersePlaces(target));
  useLayoutEffect(() => places.attach(scrollRef.current), [places]);
  const { isWhole } = useStagedPage(target !== null || verses.length <= SHORT_PAGE_BLOCKS);
  useImperativeHandle(ref, () => ({ readTopVerse: places.readTopVerse }), [places]);
  const picked = pickVerses(verses, [...chosen]);
  const isChoosing = picked.length > 0;
  return (
    <Screen>
      <View style={[styles.fill, { paddingTop: top }]}>
        {header}
        <ScrollView
          ref={scrollRef}
          style={styles.fill}
          // Le panneau tient déjà la place des onglets.
          contentContainerStyle={{ paddingBottom: SPACE[7] + (isChoosing ? 0 : tabSpace) }}
          onScroll={({ nativeEvent }) => places.noteScroll(nativeEvent.contentOffset.y)}
          scrollEventThrottle={SCROLL_THROTTLE}
          showsVerticalScrollIndicator={false}
        >
          <LibraryNotice />
          <ChapterHead opening={opening} />
          {verses.length === 0 ? (
            <PageText>Ce chapitre n’a pas pu s’ouvrir.</PageText>
          ) : (
            <ChapterText
              {...props}
              verses={verses}
              isWhole={isWhole}
              chosen={chosen}
              colors={listHighlights(notes, samePlaces.verses)}
              noted={new Set(listNotes(notes, samePlaces.verses).flatMap((note) => note.verses))}
              places={places}
              onChoose={setChosen}
            />
          )}
          {isWhole && second !== null && !second.isVerseByVerse && (
            <SecondChapters opening={opening} second={second} />
          )}
          {isWhole && <Neighbours opening={opening} onOpen={onOpen} />}
        </ScrollView>
        {isChoosing && (
          <ChosenVerses
            opening={opening}
            places={samePlaces.verses}
            verses={picked}
            onClose={() => setChosen(NO_VERSE)}
          />
        )}
      </View>
    </Screen>
  );
}

/** Titre de la page : le nom latin du livre, le chapitre, et une gravure au début des psaumes et des évangiles. */
function ChapterHead({ opening: { book, chapter } }: { readonly opening: Opening }) {
  const { ink } = useSectionGround('gold');
  const gravure = chapter === 1 ? BOOK_GRAVURES[book.id] : undefined;
  return (
    <View style={styles.head}>
      {gravure !== undefined && <PictureFigure gravure={gravure} ink={ink} />}
      <View style={styles.titles}>
        <AppText type="small" family={FONT.text} tone="inkSoft" language="la" style={styles.centered}>
          {book.latinName}
        </AppText>
        <AppText type="day" heading style={styles.centered}>
          {nameChapterAlone(book, chapter)}
        </AppText>
      </View>
    </View>
  );
}

type NeighboursProps = Pick<ChapterPageProps, 'opening' | 'onOpen'>;

/** Chapitre suivant et précédent, d'un livre à l'autre. */
function Neighbours({ opening, onOpen }: NeighboursProps) {
  const next = findNeighbour(opening, 1);
  const previous = findNeighbour(opening, -1);
  const kind = opening.book.id === PSALMS ? 'Psaume' : 'Chapitre';
  return (
    <RowGroup>
      {next !== null && (
        <Row
          title={nameChapter(next.book, next.chapter)}
          text={`${kind} suivant`}
          onPress={() => onOpen(next.book.id, next.chapter)}
        />
      )}
      {previous !== null && (
        <Row
          title={nameChapter(previous.book, previous.chapter)}
          text={`${kind} précédent`}
          onPress={() => onOpen(previous.book.id, previous.chapter)}
        />
      )}
    </RowGroup>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingTop: SPACE[4] },
  titles: { alignItems: 'center', gap: SPACE[1], paddingHorizontal: SPACE[5], paddingBottom: SPACE[4] },
  centered: { textAlign: 'center' },
});
