import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PageHeader, PageText } from '../../ui/page';
import { Screen } from '../../ui/screen';
import { Segments, type Choice } from '../../ui/segments';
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

/** « Mes versets » : surlignés, signets et notes, du plus récent au plus ancien. */
export function KeptVersesScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const { top, bottom } = useSafeAreaInsets();
  const shelf = useShelf();
  const { marks } = useBibleNotes();
  const wanted = marks.filter(({ kind }) => filter === 'all' || kind === filter);
  const shown = shelf === null ? [] : wanted.filter((mark) => isReadable(shelf, mark));
  const missing = wanted.length - shown.length;
  return (
    <Screen>
      <View style={[styles.fill, { paddingTop: top }]}>
        <PageHeader title="Mes versets" />
        <FlatList
          data={shown}
          keyExtractor={({ id }) => id}
          renderItem={({ item }) => (shelf === null ? null : <KeptMark mark={item} shelf={shelf} />)}
          ListHeaderComponent={
            <>
              <View style={styles.filters}>
                <Segments label="Montrer" value={filter} choices={FILTERS} onChange={setFilter} isCompact />
              </View>
              {wanted.length === 0 && <Empty />}
            </>
          }
          ListFooterComponent={
            missing === 0 ? undefined : (
              <View style={styles.missing}>
                <PageText isSoft>{describeMissing(missing)}</PageText>
              </View>
            )
          }
          contentContainerStyle={{ paddingBottom: SPACE[7] + bottom }}
        />
      </View>
    </Screen>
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

function Empty() {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.empty, { borderColor: colors.hairline }]}>
      <AppText type="ui" family={FONT.text} tone="inkSoft">
        Rien ici pour le moment. En lisant la Bible, touchez un verset.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  filters: { paddingHorizontal: SPACE[4], paddingBottom: SPACE[4] },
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
