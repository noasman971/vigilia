import type { BookDocument, BookLine } from '@vigilia/content-schema';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { announce } from '../../accessibility/announce';
import {
  linkToNextChapter,
  placePassage,
  readAskedPassage,
  type AskedPassage,
  type BookPassageParams,
} from '../../books/book-address';
import { describeSource, formatSpan, readSpan, sortSpans, type TextSpan } from '../../books/book-passages';
import {
  findChapter,
  isSummaryTitle,
  nameChapter,
  nameChapterButton,
  nameNeighbour,
  readBookCredit,
  readChapterLines,
  repeatsPartName,
  type FoundChapter,
} from '../../books/book-texts';
import { useBookLibrary } from '../../library/library-context';
import { PageTabs } from '../../navigation/page-tabs';
import { useGoBack } from '../../navigation/use-go-back';
import { useSettings } from '../../preferences/settings-context';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PageHeader } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { Screen } from '../../ui/screen';
import { BookLines } from './book-lines';
import {
  digestChapter,
  hasBookBookmark,
  listBookHighlights,
  listBookNotes,
  toggleBookBookmark,
  type EditedChapter,
} from './book-notes';
import { BookTextSheet } from './book-text-sheet';
import { ChosenSentences } from './chosen-sentences';
import { MISSING, MissingBook } from './missing-book';
import { useBook } from './use-book';
import { changeBookNotes, useBookNotes } from './use-book-notes';
import { useChapterPlace } from './use-chapter-place';

/** Suivi du défilement, en ms : il ne sert qu'à savoir quelle ligne est en haut. */
const SCROLL_THROTTLE = 64;

type BookChapterScreenProps = { readonly id: string; readonly chapter: string };

/** Lecture d'un livre, un chapitre par page. */
export function BookChapterScreen({ id, chapter }: BookChapterScreenProps) {
  const { settings } = useSettings();
  const params = useLocalSearchParams<BookPassageParams>();
  // Venu d'une liste, « Retour » y ramène, même après le chapitre suivant.
  const [isFromList] = useState(params.ligne !== undefined);
  const [isSetting, setSetting] = useState(false);
  const book = useBook(id);
  const library = useBookLibrary();
  const lines = readChapterLines(library, id, chapter);
  const found = book === null ? null : findChapter(book, chapter);
  useScreenAwake(settings.keepAwake, useId());
  if (book === null) return <MissingBook>{MISSING.book}</MissingBook>;
  if (lines === null || found === null) return <MissingBook>{MISSING.chapter}</MissingBook>;
  return (
    <>
      <ChapterPage
        key={chapter}
        {...{ id, book, chapter, lines, found, isFromList }}
        credit={readBookCredit(library, id)}
        asked={readAskedPassage(params, lines)}
        onOpenSettings={() => setSetting(true)}
      />
      <BookTextSheet visible={isSetting} onClose={() => setSetting(false)} />
    </>
  );
}

type ChapterPageProps = BookChapterScreenProps & {
  readonly book: BookDocument;
  readonly lines: readonly BookLine[];
  readonly found: FoundChapter;
  /** Mention à donner avec un passage copié ou partagé (`readBookCredit`). */
  readonly credit: string;
  /** Passage à montrer ; `null` : le chapitre s'ouvre où on l'a laissé. */
  readonly asked: AskedPassage | null;
  readonly isFromList: boolean;
  readonly onOpenSettings: () => void;
};

const NO_SENTENCE: ReadonlySet<string> = new Set();

/** Ce que le lecteur a gardé dans ce chapitre, et les phrases qu'il vient de choisir. */
function useChapterMarks(place: EditedChapter) {
  const notes = useBookNotes();
  const [chosen, setChosen] = useState(NO_SENTENCE);
  const toggle = useCallback((sentence: TextSpan) => {
    setChosen((former) => {
      const next = new Set(former);
      const key = formatSpan(sentence);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }, []);
  return {
    ...{ chosen, toggle },
    clear: () => setChosen(NO_SENTENCE),
    spans: sortSpans([...chosen].map(readSpan).filter((span) => span !== null)),
    isBookmarked: hasBookBookmark(notes, place),
    highlights: useMemo(() => listBookHighlights(notes, place), [notes, place]),
    notes: useMemo(() => listBookNotes(notes, place), [notes, place]),
  };
}

/** À monter de neuf pour chaque chapitre : la page repart de sa place, sans phrase choisie. */
function ChapterPage(props: ChapterPageProps) {
  const { id, book, chapter, lines, found, credit, asked, isFromList, onOpenSettings } = props;
  const router = useRouter();
  const goBack = useGoBack();
  const { top } = useSafeAreaInsets();
  const { places, keep } = useChapterPlace({
    ...{ id, book, chapter, lineCount: lines.length },
    asked: asked === null ? null : placePassage(asked, lines),
  });
  const here = useMemo(() => ({ book: id, chapter, edition: digestChapter(lines) }), [id, chapter, lines]);
  const marks = useChapterMarks(here);
  const page = useRef<ScrollViewInstance>(null);
  useLayoutEffect(() => places.attach(page.current), [places]);
  return (
    <Screen>
      <View style={[styles.fill, { paddingTop: top }]}>
        <ChapterHeader
          title={(found.entry.number === null ? null : nameChapter(book, chapter)) ?? found.part.name}
          onBack={() =>
            isFromList ? goBack() : router.dismissTo({ pathname: '/livre/[livre]', params: { livre: id } })
          }
        >
          <ChapterButtons place={here} isBookmarked={marks.isBookmarked} onOpenSettings={onOpenSettings} />
        </ChapterHeader>
        <ScrollView
          ref={page}
          testID="book-page"
          style={styles.fill}
          contentContainerStyle={styles.page}
          onScroll={({ nativeEvent }) => places.noteScroll(nativeEvent.contentOffset.y)}
          onScrollEndDrag={keep}
          onMomentumScrollEnd={keep}
          scrollEventThrottle={SCROLL_THROTTLE}
          showsVerticalScrollIndicator={false}
        >
          {found.entry.title !== '' && !repeatsPartName(found.part, found.entry) && (
            <ChapterTitle title={found.entry.title} />
          )}
          <BookLines
            {...{ lines, places }}
            found={asked}
            chosen={marks.chosen}
            highlights={marks.highlights}
            notes={marks.notes}
            onToggle={marks.toggle}
          />
          <Neighbours
            book={book}
            found={found}
            onOpen={(next) => {
              router.setParams(linkToNextChapter(next));
              const name = nameChapter(book, next);
              if (name !== null) announce(name);
            }}
          />
        </ScrollView>
        {marks.spans.length > 0 && (
          <ChosenSentences
            {...{ place: here, lines }}
            source={describeSource(book, chapter, credit)}
            spans={marks.spans}
            onClose={marks.clear}
          />
        )}
        <PageTabs />
      </View>
    </Screen>
  );
}

type ChapterButtonsProps = {
  readonly place: EditedChapter;
  readonly isBookmarked: boolean;
  readonly onOpenSettings: () => void;
};

function ChapterButtons({ place, isBookmarked, onOpenSettings }: ChapterButtonsProps) {
  const router = useRouter();
  return (
    <>
      <RoundButton
        icon="bookmark"
        label="Signet sur ce chapitre"
        isActive={isBookmarked}
        onPress={() => changeBookNotes((notes) => toggleBookBookmark(notes, place, Date.now()))}
      />
      <RoundButton
        icon="search"
        label="Chercher dans ce livre"
        onPress={() => router.navigate({ pathname: '/livres/recherche', params: { livre: place.book } })}
      />
      <RoundButton icon="settings" label="Réglages de lecture" onPress={onOpenSettings} />
    </>
  );
}

type ChapterHeaderProps = {
  readonly title: string;
  readonly onBack: () => void;
  readonly children: ReactNode;
};

/** Titre et boutons ; en très grand texte, les boutons passent dessous : à côté, le titre sortirait de l'écran. */
function ChapterHeader({ title, onBack, children }: ChapterHeaderProps) {
  const { shape } = useAppTheme();
  if (!shape.isNarrow) {
    return (
      <PageHeader title={title} onBack={onBack}>
        {children}
      </PageHeader>
    );
  }
  return (
    <>
      <PageHeader title={title} onBack={onBack} />
      <View style={styles.buttons}>{children}</View>
    </>
  );
}

/** Un titre long comme un résumé se lit en petit, aligné à gauche : en grand, il remplirait l'écran. */
function ChapterTitle({ title }: { readonly title: string }) {
  if (isSummaryTitle(title)) {
    return (
      <AppText
        type="ui"
        family={FONT.textItalic}
        tone="inkSoft"
        heading
        style={[styles.title, styles.summary]}
      >
        {title}
      </AppText>
    );
  }
  return (
    <AppText type="mass" heading style={styles.title}>
      {title}
    </AppText>
  );
}

type NeighboursProps = Pick<ChapterPageProps, 'book' | 'found'> & {
  readonly onOpen: (chapter: string) => void;
};

/** Chapitre suivant et précédent, d'une partie à l'autre. */
function Neighbours({ book, found: { previous, next }, onOpen }: NeighboursProps) {
  const describe = (id: string | null, side: 'next' | 'previous') => {
    const place = id === null ? null : findChapter(book, id);
    if (id === null || place === null) return null;
    const title = nameChapterButton(book, id);
    if (title === null) return null;
    const text = nameNeighbour(place.part, side);
    return (
      <Row title={title} text={text} accessibilityLabel={`${title} ${text}`} onPress={() => onOpen(id)} />
    );
  };
  return (
    <RowGroup>
      {describe(next, 'next')}
      {describe(previous, 'previous')}
    </RowGroup>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingBottom: SPACE[7] },
  title: {
    textAlign: 'center',
    paddingHorizontal: SPACE[6],
    paddingTop: SPACE[4],
    paddingBottom: SPACE[5],
  },
  summary: { textAlign: 'left' },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end' },
});
