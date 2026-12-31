import { useRouter } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listBooks } from '../../books/book-texts';
import { useBookLibrary } from '../../library/library-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PageHeader, PageText } from '../../ui/page';
import { Screen } from '../../ui/screen';
import { Segments, type Choice } from '../../ui/segments';
import { isChapterHere, KeptPassage } from '../books/kept-passage';
import { useBookNotes } from '../books/use-book-notes';
import { linkToPassage } from './bible-address';
import type { BibleMark } from './bible-notes';
import { formatReference, joinVerses, pickVerses } from './reference';
import { PSALMS, type Shelf } from './shelf';
import { useBibleNotes } from './use-bible-notes';
import { useShelf } from './use-shelf';
import { VerseEntry } from './verse-entry';

type Filter = 'all' | BibleMark['kind'];

const FILTERS: readonly Choice<Filter>[] = [
  { value: 'all', label: 'Tout' },
  { value: 'highlight', label: 'Surlignés' },
  { value: 'bookmark', label: 'Signets' },
  { value: 'note', label: 'Notes' },
];

const listVerses = (mark: BibleMark): readonly number[] =>
  mark.kind === 'highlight' ? [mark.verse] : mark.kind === 'note' ? mark.verses : [];

/** Vrai si la Bible où la marque a été posée est sur ce téléphone. */
const isReadable = (shelf: Shelf, { bible, book, chapter }: BibleMark): boolean =>
  chapter <= (shelf.find(bible)?.countChapters(book) ?? 0);

function describeMissing(count: number): string {
  return count === 1
    ? 'Une marque est dans une Bible qui n’est pas ouverte.'
    : `${count} marques sont dans des Bibles qui ne sont pas ouvertes.`;
}

const describeMissingBooks = (count: number): string =>
  count === 1
    ? 'Une marque est dans un livre que cette app n’a pas.'
    : `${count} marques sont dans des livres que cette app n’a pas.`;

/** Où les marques ont été posées. */
type Place = 'bible' | 'books';

const PLACES: readonly Choice<Place>[] = [
  { value: 'bible', label: 'Bible' },
  { value: 'books', label: 'Livres' },
];

/** « Mes versets » : surlignés, signets et notes, de la Bible ou des livres, du plus récent au plus ancien. */
export function KeptVersesScreen() {
  const [place, setPlace] = useState<Place>('bible');
  const [filter, setFilter] = useState<Filter>('all');
  const { top } = useSafeAreaInsets();
  const hasBooks = listBooks(useBookLibrary()).length > 0;
  const hasBookMarks = useBookNotes().marks.length > 0;
  const head = (
    <View style={styles.filters}>
      {(hasBooks || hasBookMarks) && (
        <Segments label="Marques" value={place} choices={PLACES} onChange={setPlace} isCompact />
      )}
      <Segments label="Montrer" value={filter} choices={FILTERS} onChange={setFilter} isCompact />
    </View>
  );
  return (
    <Screen>
      <View style={[styles.fill, { paddingTop: top }]}>
        <PageHeader title="Mes versets" />
        {place === 'bible' ? <KeptVerses {...{ filter, head }} /> : <KeptPassages {...{ filter, head }} />}
      </View>
    </Screen>
  );
}

type KeptProps = { readonly filter: Filter; readonly head: ReactElement };

function KeptVerses({ filter, head }: KeptProps) {
  const shelf = useShelf();
  const wanted = useBibleNotes().marks.filter(({ kind }) => filter === 'all' || kind === filter);
  const shown = shelf === null ? [] : wanted.filter((mark) => isReadable(shelf, mark));
  const missing = wanted.length - shown.length;
  return (
    <MarkList
      {...{ head, marks: shown }}
      render={(mark) => (shelf === null ? null : <KeptMark mark={mark} shelf={shelf} />)}
      empty={wanted.length === 0 ? 'Rien ici pour le moment. En lisant la Bible, touchez un verset.' : null}
      missing={missing === 0 ? null : describeMissing(missing)}
    />
  );
}

function KeptPassages({ filter, head }: KeptProps) {
  const library = useBookLibrary();
  const wanted = useBookNotes().marks.filter(({ kind }) => filter === 'all' || kind === filter);
  const shown = wanted.filter((mark) => isChapterHere(library, mark));
  const missing = wanted.length - shown.length;
  return (
    <MarkList
      {...{ head, marks: shown }}
      render={(mark) => (library === null ? null : <KeptPassage mark={mark} library={library} />)}
      empty={wanted.length === 0 ? 'Rien ici pour le moment. En lisant un livre, touchez une phrase.' : null}
      missing={missing === 0 ? null : describeMissingBooks(missing)}
    />
  );
}

type MarkListProps<Mark> = {
  readonly head: ReactElement;
  readonly marks: readonly Mark[];
  readonly render: (mark: Mark) => ReactElement | null;
  /** Phrase d'une liste vide ; `null` : elle ne l'est pas. */
  readonly empty: string | null;
  /** Ce que l'app ne peut pas montrer ; `null` : rien. */
  readonly missing: string | null;
};

function MarkList<Mark extends { readonly id: string }>(props: MarkListProps<Mark>) {
  const { head, marks, render, empty, missing } = props;
  const { bottom } = useSafeAreaInsets();
  return (
    <FlatList
      data={marks}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => render(item)}
      ListHeaderComponent={
        <>
          {head}
          {empty !== null && <Empty>{empty}</Empty>}
        </>
      }
      ListFooterComponent={
        missing === null ? undefined : (
          <View style={styles.missing}>
            <PageText isSoft>{missing}</PageText>
          </View>
        )
      }
      contentContainerStyle={{ paddingBottom: SPACE[7] + bottom }}
    />
  );
}

type KeptMarkProps = { readonly mark: BibleMark; readonly shelf: Shelf };

/** Marque du lecteur, avec le texte de la Bible où il l'a posée. */
function KeptMark({ mark, shelf }: KeptMarkProps) {
  const router = useRouter();
  const reading = shelf.find(mark.bible);
  const book = reading?.books.find(({ id }) => id === mark.book);
  if (reading === null || book === undefined) return null;
  const numbers = listVerses(mark);
  const reference = formatReference(book, mark.chapter, numbers);
  const open = () => router.dismissTo(linkToPassage(mark, numbers[0] ?? null));
  if (mark.kind === 'bookmark') {
    const text = book.id === PSALMS ? 'Psaume entier' : 'Chapitre entier';
    return <VerseEntry reference={reference} text={text} onPress={open} />;
  }
  const chapter = reading.readChapter(mark.book, mark.chapter);
  return (
    <VerseEntry
      reference={reference}
      words={[{ text: joinVerses(pickVerses(chapter, numbers), chapter), isMatch: false }]}
      language={reading.bible.language}
      color={mark.kind === 'highlight' ? mark.color : undefined}
      note={mark.kind === 'note' ? mark.text : undefined}
      onPress={open}
    />
  );
}

function Empty({ children }: { readonly children: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.empty, { borderColor: colors.hairline }]}>
      <AppText type="ui" family={FONT.text} tone="inkSoft">
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  filters: { gap: SPACE[2], paddingHorizontal: SPACE[4], paddingBottom: SPACE[4] },
  missing: { paddingTop: SPACE[4] },
  empty: {
    marginHorizontal: SPACE[4],
    paddingHorizontal: SPACE[5],
    paddingVertical: SPACE[4],
    borderWidth: STROKE.contour,
    borderStyle: 'dashed',
    borderRadius: RADIUS.card,
  },
});
