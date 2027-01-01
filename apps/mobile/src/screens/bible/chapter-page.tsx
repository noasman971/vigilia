import { useRouter } from 'expo-router';
import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BookId } from '../../library/library-types';
import type { GravureName } from '../../gravures/gravure-names';
import { ListeningPanel } from '../../listening/listening-panel';
import { PageGuideProvider } from '../../listening/read-aloud-context';
import { findReadVerse } from '../../listening/spoken-text';
import type { Listening } from '../../listening/use-listening';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { planStages } from '../../reading/page-stages';
import { useStagedPage } from '../../reading/use-staged-page';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { Entrance, type EntranceFrom } from '../../ui/entrance';
import { PageText } from '../../ui/page';
import { PictureFigure } from '../../ui/picture-cards';
import { Row, RowGroup } from '../../ui/rows';
import { Screen } from '../../ui/screen';
import { Touchable } from '../../ui/touchable';
import { ChapterLinks } from '../links/chapter-links';
import { linkToIntroduction } from './bible-address';
import { listHighlights, listNotes, type VerseLayout } from './bible-notes';
import type { SamePlaces } from './chapter-match';
import { ChapterText, SecondChapters, type SecondText } from './chapter-text';
import { ChosenVerses } from './chosen-verses';
import { CommentarySheet } from './commentary-sheet';
import { LibraryNotice } from './library-notice';
import { findNeighbour, type Opening } from './opening';
import { nameChapter, nameChapterAlone, pickVerses } from './reference';
import { PSALMS } from './shelf';
import { useBibleNotes } from './use-bible-notes';
import { VERSE_PLACE } from './use-bible-listening';
import { useChapterComments, type ChapterComments } from './use-chapter-comments';
import { createVersePlaces } from './verse-places';

/** Gravure en tête de chaque chapitre des psaumes et des évangiles. */
const BOOK_GRAVURES: Readonly<Record<BookId, GravureName>> = {
  ps: 'choeur',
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
  readonly listening: Listening;
  /** D'où vient ce chapitre ; `null` : il est là, sans mouvement. */
  readonly arrival: ChapterArrival | null;
};

/** Un autre livre s'ouvre : gravure, titre, texte. Un autre chapitre glisse du côté où l'on va. */
export type ChapterArrival = 'book' | 'next' | 'previous';

const BOOK_OPENING = { duration: 560, delay: 80, step: 90, travel: 14 } as const;
const CHAPTER_TURN = { duration: 400, delay: 80, travel: 40 } as const;

/** Mouvement d'un bloc de la page : la gravure (0), le titre (1), le texte (2). */
function describeArrival(arrival: ChapterArrival | null, rank: 0 | 1 | 2): EntranceFrom | null {
  if (arrival === null) return null;
  if (arrival !== 'book') {
    const { travel, ...turn } = CHAPTER_TURN;
    return { ...turn, x: arrival === 'next' ? travel : -travel };
  }
  const { duration, delay, step, travel } = BOOK_OPENING;
  const place = rank === 0 ? { scale: 0.94 } : { y: rank * travel };
  return { duration, delay: delay + step * rank, ...place };
}

/** Un chapitre entier. À monter de neuf pour chaque chapitre : la page repart d'en haut, sans verset choisi. */
export function ChapterPage({ ref, header, ...props }: ChapterPageProps) {
  const { opening, second, samePlaces, onOpen, listening } = props;
  const { scroll } = listening;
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
  useLayoutEffect(() => {
    scroll.attach(scrollRef.current);
    places.attach(scrollRef.current);
  }, [places, scroll]);
  const { shownCount, isWhole } = useStagedPage(() => (target === null ? planStages(verses.length) : []));
  useImperativeHandle(ref, () => ({ readTopVerse: places.readTopVerse }), [places]);
  const comments = useChapterComments({ bible: reading.bible.id, book, chapter }, verses);
  const [commentedVerse, setCommentedVerse] = useState<number | null>(null);
  const [isCommenting, setCommenting] = useState(false);
  const openComment = useCallback(
    (verse: number) => {
      setCommentedVerse(verse);
      setCommenting(true);
    },
    [setCommentedVerse, setCommenting],
  );
  const picked = pickVerses(verses, [...chosen]);
  const isChoosing = picked.length > 0;
  return (
    <Screen>
      <PageGuideProvider follow={listening.follow} commands={listening.commands}>
        <View style={[styles.fill, { paddingTop: top }]}>
          {header}
          <ScrollView
            ref={scrollRef}
            style={styles.fill}
            // Le panneau tient déjà la place des onglets.
            contentContainerStyle={{
              paddingBottom: SPACE[7] + (isChoosing || listening.isOpen ? 0 : tabSpace),
            }}
            onScroll={(event) => {
              scroll.onScroll(event);
              places.noteScroll(event.nativeEvent.contentOffset.y);
            }}
            onScrollBeginDrag={scroll.onScrollBeginDrag}
            scrollEventThrottle={SCROLL_THROTTLE}
            showsVerticalScrollIndicator={false}
          >
            <LibraryNotice />
            <ChapterHead opening={opening} comments={comments} arrival={props.arrival} />
            {verses.length === 0 ? (
              <PageText>Ce chapitre n’a pas pu s’ouvrir.</PageText>
            ) : (
              <ChapterText
                {...props}
                verses={verses}
                shownCount={shownCount}
                chosen={chosen}
                colors={listHighlights(notes, samePlaces.verses)}
                noted={new Set(listNotes(notes, samePlaces.verses).flatMap((note) => note.verses))}
                places={places}
                comments={comments}
                onComment={openComment}
                onChoose={setChosen}
                readVerse={findReadVerse(listening.readKey, VERSE_PLACE)}
                entrance={describeArrival(props.arrival, 2)}
              />
            )}
            {isWhole && second !== null && !second.isVerseByVerse && (
              <SecondChapters opening={opening} second={second} />
            )}
            {isWhole && <ChapterLinks opening={opening} />}
            {isWhole && <Neighbours opening={opening} onOpen={onOpen} />}
          </ScrollView>
          {isChoosing && (
            <ChosenVerses
              opening={opening}
              places={samePlaces.verses}
              verses={picked}
              onComment={comments.isAvailable ? openComment : undefined}
              onClose={() => setChosen(NO_VERSE)}
            />
          )}
          <ListeningPanel isCovered={isChoosing} listening={listening} />
          {commentedVerse !== null && (
            <CommentarySheet
              visible={isCommenting}
              bible={reading.bible.id}
              book={book}
              chapter={chapter}
              verse={commentedVerse}
              verses={verses}
              onVerse={setCommentedVerse}
              onClose={() => setCommenting(false)}
            />
          )}
        </View>
      </PageGuideProvider>
    </Screen>
  );
}

type ChapterHeadProps = {
  readonly opening: Opening;
  readonly comments: ChapterComments;
  readonly arrival: ChapterArrival | null;
};

/** Titre de la page : une gravure, le nom latin du livre, le chapitre, l'introduction et le sommaire. */
function ChapterHead({ opening: { book, chapter }, comments, arrival }: ChapterHeadProps) {
  const router = useRouter();
  const { introducer, title } = comments;
  const { ink } = useSectionGround(book.id === PSALMS ? 'gold' : 'azure');
  const gravure = BOOK_GRAVURES[book.id];
  return (
    <View style={styles.head}>
      {gravure !== undefined && (
        <Entrance from={describeArrival(arrival, 0)}>
          <PictureFigure gravure={gravure} ink={ink} />
        </Entrance>
      )}
      <Entrance from={describeArrival(arrival, 1)} style={styles.titles}>
        <AppText type="small" family={FONT.text} tone="inkSoft" language="la" style={styles.centered}>
          {book.latinName}
        </AppText>
        <AppText type="day" heading style={styles.centered}>
          {nameChapterAlone(book, chapter)}
        </AppText>
        {introducer !== null && (
          <Touchable
            onPress={() => router.navigate(linkToIntroduction(book.id, introducer))}
            style={styles.link}
          >
            <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.underlined}>
              Introduction
            </AppText>
          </Touchable>
        )}
        {title !== null && (
          <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
            {title}
          </AppText>
        )}
      </Entrance>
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
  link: { paddingHorizontal: SPACE[4] },
  underlined: { textDecorationLine: 'underline' },
});
