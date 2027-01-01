import type { BookDocument, BookLine, CommentedPassage, WrittenReference } from '@vigilia/content-schema';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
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
import { planChapterStages } from '../../books/chapter-stages';
import type { LinePlaces } from '../../books/line-places';
import { ListenButton } from '../../listening/listen-button';
import { describeListenedChapter, findListeningStart } from '../../listening/listened-chapter';
import { ListeningPanel } from '../../listening/listening-panel';
import { PageGuideProvider } from '../../listening/read-aloud-context';
import { useListening } from '../../listening/use-listening';
import { useBookLibrary } from '../../library/library-context';
import { readBookLinks } from '../../links/link-tables';
import { PageTabs } from '../../navigation/page-tabs';
import { useGoBack } from '../../navigation/use-go-back';
import { useSettings } from '../../preferences/settings-context';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { useStagedPage } from '../../reading/use-staged-page';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, TARGET } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PageHeader } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { Screen } from '../../ui/screen';
import { Touchable } from '../../ui/touchable';
import { linkToVulgate } from '../bible/bible-address';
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

/** Le chapitre ouvert, pour les marques du lecteur. L'empreinte d'un long chapitre ne se calcule que s'il en a une ici. */
const describeChapter = (book: string, chapter: string, lines: readonly BookLine[]): EditedChapter => ({
  ...{ book, chapter },
  get edition() {
    return digestChapter(lines);
  },
});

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

const NO_REFERENCE: readonly WrittenReference[] = [];

/** Références à la Bible de ce chapitre, et le passage qu'il commente. */
function useChapterReferences(book: string, chapter: string) {
  const router = useRouter();
  const links = readBookLinks(useBookLibrary(), book, chapter);
  const open = useCallback(
    ([, , , place, number, verse]: WrittenReference) => router.dismissTo(linkToVulgate(place, number, verse)),
    [router],
  );
  return { references: links?.references ?? NO_REFERENCE, comments: links?.comments ?? null, open };
}

type ListenedChapter = Pick<ChapterPageProps, 'id' | 'chapter' | 'lines' | 'found'> & {
  readonly places: LinePlaces;
};

/** Écoute du chapitre, à partir de la ligne en haut de l'écran. Le chapitre suivant s'enchaîne. */
function useChapterListening({ id, chapter, lines, found, places }: ListenedChapter) {
  const router = useRouter();
  const { next } = found;
  const text = useMemo(
    () =>
      describeListenedChapter({
        ...{ book: id, chapter, lines, next },
        open: (chosen) => router.setParams(linkToNextChapter(chosen)),
      }),
    [id, chapter, lines, next, router],
  );
  return useListening(text, () => findListeningStart(text, places.readTop()));
}

/** À monter de neuf pour chaque chapitre : la page repart de sa place, sans phrase choisie. */
function ChapterPage(props: ChapterPageProps) {
  const { id, book, chapter, lines, found, credit, asked, isFromList, onOpenSettings } = props;
  const router = useRouter();
  const goBack = useGoBack();
  const { top } = useSafeAreaInsets();
  const { places, startLine, keep } = useChapterPlace({
    ...{ id, book, chapter, lineCount: lines.length },
    asked: asked === null ? null : placePassage(asked, lines),
  });
  const { shownCount, isWhole } = useStagedPage(() => planChapterStages(lines, startLine));
  const here = useMemo(() => describeChapter(id, chapter, lines), [id, chapter, lines]);
  const marks = useChapterMarks(here);
  const links = useChapterReferences(id, chapter);
  const listening = useChapterListening({ id, chapter, lines, found, places });
  const { scroll } = listening;
  const page = useRef<ScrollViewInstance>(null);
  useLayoutEffect(() => {
    scroll.attach(page.current);
    places.attach(page.current);
  }, [places, scroll]);
  // La voix fait avancer la page : la place du lecteur avance avec elle.
  useEffect(() => {
    if (listening.readKey !== null) keep();
  }, [listening.readKey, keep]);
  return (
    <Screen>
      <PageGuideProvider follow={listening.follow} commands={listening.commands}>
        <View style={[styles.fill, { paddingTop: top }]}>
          <ChapterHeader
            title={(found.entry.number === null ? null : nameChapter(book, chapter)) ?? found.part.name}
            onBack={() =>
              isFromList ? goBack() : router.dismissTo({ pathname: '/livre/[livre]', params: { livre: id } })
            }
          >
            <ListenButton listening={listening} />
            <ChapterButtons place={here} isBookmarked={marks.isBookmarked} onOpenSettings={onOpenSettings} />
          </ChapterHeader>
          <ScrollView
            ref={page}
            testID="book-page"
            style={styles.fill}
            contentContainerStyle={styles.page}
            onScroll={(event) => {
              scroll.onScroll(event);
              places.noteScroll(event.nativeEvent.contentOffset.y);
            }}
            onScrollBeginDrag={scroll.onScrollBeginDrag}
            onScrollEndDrag={keep}
            onMomentumScrollEnd={keep}
            scrollEventThrottle={SCROLL_THROTTLE}
            showsVerticalScrollIndicator={false}
          >
            {found.entry.title !== '' && !repeatsPartName(found.part, found.entry) && (
              <ChapterTitle title={found.entry.title} comments={links.comments} />
            )}
            <BookLines
              {...{ lines, shownCount, places }}
              found={asked}
              chosen={marks.chosen}
              highlights={marks.highlights}
              notes={marks.notes}
              onToggle={marks.toggle}
              references={links.references}
              onOpenLink={links.open}
              read={listening.readKey}
            />
            {isWhole && (
              <Neighbours
                book={book}
                found={found}
                onOpen={(next) => {
                  router.setParams(linkToNextChapter(next));
                  const name = nameChapter(book, next);
                  if (name !== null) announce(name);
                }}
              />
            )}
          </ScrollView>
          {marks.spans.length > 0 && (
            <ChosenSentences
              {...{ place: here, lines }}
              source={describeSource(book, chapter, credit)}
              spans={marks.spans}
              onClose={marks.clear}
            />
          )}
          <ListeningPanel hasTabsBelow isCovered={marks.spans.length > 0} listening={listening} />
          <PageTabs />
        </View>
      </PageGuideProvider>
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

/** « Retour », quatre boutons et les blancs de l'en-tête, en dp ; largeur d'une lettre du titre, en part du corps. */
const AROUND_TITLE = 5 * TARGET.normal + 5 * SPACE[1] + 2 * SPACE[2];
const LETTER_EM = 0.62;

/** Titre et boutons. Si un mot du titre se couperait à côté des boutons (très grand texte, « vingt-deuxième »), ils passent dessous. */
function ChapterHeader({ title, onBack, children }: ChapterHeaderProps) {
  const { shape } = useAppTheme();
  const { fontSize } = resolveTypeSize('block', shape.fontScale, shape.width);
  const longestWord = Math.max(...title.split(' ').map((word) => word.length));
  if (!shape.isNarrow && longestWord * LETTER_EM * fontSize <= shape.width - AROUND_TITLE) {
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

type ChapterTitleProps = {
  readonly title: string;
  /** Passage de la Bible que ce titre donne : il l'ouvre. */
  readonly comments: CommentedPassage | null;
};

/** Titre du chapitre. Souligné, il ouvre le passage que le chapitre commente. */
function ChapterTitle({ title, comments }: ChapterTitleProps) {
  const router = useRouter();
  if (comments === null) return <TitleText title={title} />;
  const [chapter, verse] = comments.from;
  return (
    <Touchable
      accessibilityLabel={title}
      accessibilityHint="Ouvre ce passage dans la Bible"
      onPress={() => router.dismissTo(linkToVulgate(comments.book, chapter, verse))}
    >
      <TitleText title={title} isLink />
    </Touchable>
  );
}

type TitleTextProps = { readonly title: string; readonly isLink?: boolean };

/** Un titre long comme un résumé se lit en petit, aligné à gauche : en grand, il remplirait l'écran. */
function TitleText({ title, isLink = false }: TitleTextProps) {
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
    <AppText type="mass" heading style={[styles.title, isLink && styles.link]}>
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
  link: { textDecorationLine: 'underline' },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end' },
});
