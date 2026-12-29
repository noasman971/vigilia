import { useEffect, useRef, useState, type RefObject } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import type { Book, BookId, BookSection } from '../../library/library-types';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Icon } from '../../ui/icon';
import { Segments, type Choice } from '../../ui/segments';
import { Touchable } from '../../ui/touchable';
import type { Opening } from './opening';
import { nameChapter } from './reference';
import type { Reading } from './shelf';
import { createVersePlaces } from './verse-places';

type Testament = 'old' | 'new';

const TESTAMENTS: readonly Choice<Testament>[] = [
  { value: 'old', label: 'Ancien Testament' },
  { value: 'new', label: 'Nouveau Testament' },
];
const SECTIONS: readonly { readonly section: BookSection; readonly name: string; readonly in: Testament }[] =
  [
    { section: 'law', name: 'La Loi', in: 'old' },
    { section: 'history', name: 'Livres historiques', in: 'old' },
    { section: 'wisdom', name: 'Livres sapientiaux', in: 'old' },
    { section: 'prophets', name: 'Prophètes', in: 'old' },
    { section: 'gospels', name: 'Évangiles', in: 'new' },
    { section: 'acts-and-letters', name: 'Actes et Épîtres', in: 'new' },
    { section: 'revelation', name: 'Apocalypse', in: 'new' },
  ];

/** Six numéros par rangée ; moins si le texte est grand. */
const COLUMNS = { normal: 6, narrow: 4 } as const;
/** Rangées montrées au-dessus du chapitre ouvert. */
const ROWS_ABOVE = 2;
/** Le livre ouvert, dans les mesures de la liste. */
const HERE = 0;

type BooksSheetProps = {
  readonly visible: boolean;
  /** Bible dont on montre les livres. */
  readonly reading: Reading;
  readonly opening: Opening;
  readonly onChoose: (book: BookId, chapter: number) => void;
  readonly onClose: () => void;
};

/** Feuille des livres, ouverte à celui qu'on lit : ses parties, ses livres, puis les chapitres du livre touché. */
export function BooksSheet({ visible, reading, opening, onChoose, onClose }: BooksSheetProps) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  return (
    <BottomSheet visible={visible} title="Livres" variant="tall" onClose={onClose} scrollRef={scrollRef}>
      <BookList reading={reading} opening={opening} onChoose={onChoose} scrollRef={scrollRef} />
    </BottomSheet>
  );
}

type BookListProps = Pick<BooksSheetProps, 'reading' | 'opening' | 'onChoose'> & {
  readonly scrollRef: RefObject<ScrollViewInstance | null>;
};

function BookList({ reading, opening, onChoose, scrollRef }: BookListProps) {
  const current = opening.book;
  const [testament, setTestament] = useState<Testament>(
    () => SECTIONS.find(({ section }) => section === current.section)?.in ?? 'old',
  );
  const [opened, setOpened] = useState<BookId | null>(current.id);
  const [places] = useState(() => createVersePlaces(HERE));
  useEffect(() => places.attach(scrollRef.current), [places, scrollRef]);
  const books = reading.books.filter(({ id }) => reading.countChapters(id) > 0);
  const press = (book: Book) => {
    if (reading.countChapters(book.id) === 1) onChoose(book.id, 1);
    else setOpened(opened === book.id ? null : book.id);
  };
  const isInTestament = (book: Book, wanted: Testament) =>
    SECTIONS.some((part) => part.section === book.section && part.in === wanted);
  const hasBoth = TESTAMENTS.every(({ value }) => books.some((book) => isInTestament(book, value)));
  // Le livre ouvert dit sa hauteur, ou celle de son chapitre dans la grille : la liste y va une fois.
  const placeHere = (top: number, inside: number) => {
    places.placeVerses(HERE, [[HERE, inside]]);
    places.placeBlock(HERE, top);
  };
  // Tout est au même niveau : la hauteur d'un livre se lit dans la liste, sans calcul.
  return (
    <>
      {hasBoth && (
        <View style={styles.testaments}>
          <Segments
            label="Montrer"
            value={testament}
            choices={TESTAMENTS}
            onChange={setTestament}
            isCompact
          />
        </View>
      )}
      <View onLayout={({ nativeEvent }) => places.placeList(nativeEvent.layout.y)}>
        {SECTIONS.filter((part) => part.in === testament).flatMap(({ section, name }) => {
          const inside = books.filter((book) => book.section === section);
          if (inside.length === 0) return [];
          return [
            <AppText
              key={section}
              type="small"
              family={FONT.touchStrong}
              tone="inkSoft"
              heading
              style={styles.section}
            >
              {name}
            </AppText>,
            ...inside.flatMap((book) => {
              const isOpen = opened === book.id;
              const isCurrent = book.id === current.id;
              const isAlone = reading.countChapters(book.id) === 1;
              return [
                <BookRow
                  key={book.id}
                  book={book}
                  isOpen={isOpen}
                  isCurrent={isCurrent}
                  isAlone={isAlone}
                  onPlace={isCurrent && isAlone ? (top) => placeHere(top, 0) : undefined}
                  onPress={() => press(book)}
                />,
                isOpen && !isAlone && (
                  <ChapterGrid
                    key={`${book.id} chapitres`}
                    book={book}
                    count={reading.countChapters(book.id)}
                    current={isCurrent ? opening.chapter : null}
                    onPlace={placeHere}
                    onChoose={(chapter) => onChoose(book.id, chapter)}
                  />
                ),
              ];
            }),
          ];
        })}
      </View>
    </>
  );
}

type BookRowProps = {
  readonly book: Book;
  readonly isOpen: boolean;
  readonly isCurrent: boolean;
  /** Vrai : un seul chapitre, qui s'ouvre tout de suite. */
  readonly isAlone: boolean;
  readonly onPlace?: (top: number) => void;
  readonly onPress: () => void;
};

function BookRow({ book, isOpen, isCurrent, isAlone, onPlace, onPress }: BookRowProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityState={isAlone ? { selected: isCurrent } : { expanded: isOpen, selected: isCurrent }}
      onPress={onPress}
      onLayout={onPlace && (({ nativeEvent }) => onPlace(nativeEvent.layout.y))}
      style={[styles.book, { borderColor: colors.hairline }]}
    >
      <AppText
        type="ui"
        family={isCurrent ? FONT.touchStrong : FONT.touch}
        tone={isCurrent ? 'rubric' : 'ink'}
        style={styles.bookName}
      >
        {book.name}
      </AppText>
      <Icon name={isOpen && !isAlone ? 'down' : 'right'} size={20} color={colors.inkSoft} />
    </Touchable>
  );
}

type ChapterGridProps = {
  readonly book: Book;
  readonly count: number;
  /** Chapitre ouvert, s'il est de ce livre. */
  readonly current: number | null;
  /** Hauteur de la grille, et du chapitre ouvert dans la grille. */
  readonly onPlace: (top: number, inGrid: number) => void;
  readonly onChoose: (chapter: number) => void;
};

function ChapterGrid({ book, count, current, onPlace, onChoose }: ChapterGridProps) {
  const { colors, shape } = useAppTheme();
  const columns = shape.isNarrow ? COLUMNS.narrow : COLUMNS.normal;
  const place = ({ nativeEvent }: LayoutChangeEvent) => {
    if (current === null) return;
    const { y, height } = nativeEvent.layout;
    const rowHeight = height / Math.ceil(count / columns);
    onPlace(y, (Math.floor((current - 1) / columns) - ROWS_ABOVE) * rowHeight);
  };
  return (
    <View onLayout={place} style={[styles.grid, { backgroundColor: colors.block }]}>
      {Array.from({ length: count }, (_, index) => index + 1).map((chapter) => {
        const isOpen = chapter === current;
        return (
          <View key={chapter} style={[styles.cell, { width: `${100 / columns}%` }]}>
            <Touchable
              accessibilityLabel={nameChapter(book, chapter)}
              accessibilityState={{ selected: isOpen }}
              onPress={() => onChoose(chapter)}
              style={[styles.number, { backgroundColor: isOpen ? colors.ink : colors.background }]}
            >
              <AppText
                type="label"
                family={FONT.touch}
                style={[styles.digits, isOpen && { color: colors.background }]}
              >
                {String(chapter)}
              </AppText>
            </Touchable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  testaments: { paddingBottom: SPACE[3] },
  section: { paddingTop: SPACE[4], paddingBottom: SPACE[1] },
  book: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    borderBottomWidth: STROKE.hair,
  },
  bookName: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginVertical: SPACE[2],
    padding: SPACE[2],
    borderRadius: RADIUS.card,
  },
  cell: { padding: SPACE[1] },
  number: { minWidth: TARGET.minimum, borderRadius: RADIUS.medium },
  digits: { textAlign: 'center' },
});
