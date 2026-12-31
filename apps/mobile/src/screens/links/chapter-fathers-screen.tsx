import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { linkToBookPassage } from '../../books/book-address';
import { cutExcerpt } from '../../books/book-excerpt';
import { nameInBook, readBook, readChapterLines, readLineText } from '../../books/book-texts';
import { useBookLibrary } from '../../library/library-context';
import type { Library } from '../../library/library-types';
import { listFathersOnChapter, type CitingPlace } from '../../links/chapter-links';
import { SPACE } from '../../theme/tokens';
import { PageTabs } from '../../navigation/page-tabs';
import { PageHeader, PageText, SectionTitle } from '../../ui/page';
import { Screen } from '../../ui/screen';
import type { Opening } from '../bible/opening';
import { formatReference, nameChapter } from '../bible/reference';
import { VerseEntry } from '../bible/verse-entry';
import { CommentingBooks } from './commenting-books';
import { useAskedChapter } from './use-asked-chapter';

/** Un livre cite, puis donne sa référence : l'extrait commence avant elle, en caractères. */
const BEFORE_REFERENCE = 110;

/** « Chez les Pères » : les livres qui commentent ce chapitre de la Bible, puis ceux qui le citent, verset par verset. */
export function ChapterFathersScreen() {
  const { top } = useSafeAreaInsets();
  const asked = useAskedChapter();
  const library = useBookLibrary();
  const { comments, citations } =
    asked === null || library === null
      ? { comments: [], citations: [] }
      : listFathersOnChapter(library, asked.shelf, asked.opening);
  const isEmpty = comments.length + citations.length === 0;
  return (
    <Screen>
      <View style={[styles.fill, { paddingTop: top }]}>
        <PageHeader title="Chez les Pères" />
        {asked === null || library === null || isEmpty ? (
          <PageText>Aucun livre n’est relié à ce chapitre.</PageText>
        ) : (
          <FlatList
            data={citations}
            keyExtractor={({ book, chapter, line, start }) => [book, chapter, line, start].join()}
            ListHeaderComponent={
              <>
                <PageText isSoft>{nameChapter(asked.opening.book, asked.opening.chapter)}</PageText>
                {comments.length > 0 && (
                  <>
                    <SectionTitle>Ils le commentent</SectionTitle>
                    <CommentingBooks places={comments} />
                  </>
                )}
                {citations.length > 0 && <SectionTitle>Ils le citent</SectionTitle>}
              </>
            }
            renderItem={({ item }) => <Citing place={item} opening={asked.opening} library={library} />}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        )}
        <PageTabs />
      </View>
    </Screen>
  );
}

type CitingProps = { readonly place: CitingPlace; readonly opening: Opening; readonly library: Library };

/** Passage d'un livre, avec le texte du livre autour de la référence. */
function Citing({ place, opening, library }: CitingProps) {
  const router = useRouter();
  const { book: id, chapter, line, start, verses } = place;
  const book = readBook(library, id);
  const text = readLineText(readChapterLines(library, id, chapter)?.[line]);
  if (book === null || text === null) return null;
  const from = Math.max(0, start - BEFORE_REFERENCE);
  return (
    <VerseEntry
      reference={nameInBook(book, chapter)}
      words={cutExcerpt(text, from, [])}
      note={formatReference(opening.book, opening.chapter, verses)}
      onPress={() => router.navigate(linkToBookPassage({ book: id, chapter, line, start }))}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingBottom: SPACE[7] },
});
