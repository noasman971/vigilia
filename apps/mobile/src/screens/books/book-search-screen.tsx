import type { BookDocument } from '@vigilia/content-schema';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { linkToBookPassage } from '../../books/book-address';
import { cutExcerpt, findMatchPlace } from '../../books/book-excerpt';
import { listBooks, nameInBook, readBook, readChapterLines, readLineText } from '../../books/book-texts';
import {
  openSearchedBooks,
  prepareBooks,
  searchBooks,
  searchBookTitles,
  type BookPassageHit,
  type BookScope,
  type BookTitle,
} from '../../books/search-books';
import { useBookLibrary } from '../../library/library-context';
import type { Library } from '../../library/library-types';
import { useSlicedSearch, type SlicedSearch, type SlicedSearchState } from '../../search/use-sliced-search';
import { readSearchedWords } from '../../search/word-match';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PAGE_MARGIN, PageHeader, SectionTitle } from '../../ui/page';
import { Screen } from '../../ui/screen';
import { Segments } from '../../ui/segments';
import { VerseEntry } from '../bible/verse-entry';
import { SearchField } from '../search/search-field';
import { MissingBook } from './missing-book';

const SEARCH: SlicedSearch<BookScope, BookPassageHit> = {
  prepare: prepareBooks,
  search: searchBooks,
  failure: 'Recherche dans les livres arrêtée.',
};

/** Une ligne de la réponse : les titres d'abord, puis les alinéas. */
type Answer =
  | { readonly kind: 'title'; readonly title: BookTitle }
  | { readonly kind: 'passage'; readonly hit: BookPassageHit };

const makeKey = (answer: Answer): string =>
  answer.kind === 'title'
    ? `t ${answer.title.book} ${answer.title.chapter ?? ''}`
    : `p ${answer.hit.book} ${answer.hit.chapter} ${answer.hit.line}`;

/** Recherche dans les livres à lire : un titre, ou des mots. Dans tous, ou dans le livre d'où l'on vient. Rien n'est gardé. */
export function BookSearchScreen() {
  const library = useBookLibrary();
  const { livre } = useLocalSearchParams<{ livre?: string }>();
  if (library === null || listBooks(library).length === 0) {
    return <MissingBook>Les livres ne sont pas dans cette version de l’app.</MissingBook>;
  }
  const isKnown = livre !== undefined && readBook(library, livre) !== null;
  return <BookSearch library={library} opened={isKnown ? livre : null} />;
}

type BookSearchProps = {
  readonly library: Library;
  /** Livre d'où l'on vient. */
  readonly opened: string | null;
};

function BookSearch({ library, opened }: BookSearchProps) {
  const { top, bottom } = useSafeAreaInsets();
  const { mots } = useLocalSearchParams<{ mots?: string }>();
  const [typed, setTyped] = useState(mots ?? '');
  const [reach, setReach] = useState<Reach>(opened === null ? 'all' : 'one');
  const field = useRef<TextInputInstance>(null);
  const searched = useDeferredValue(typed);
  const words = useMemo(() => readSearchedWords(searched, 'fr'), [searched]);
  const book = reach === 'one' ? opened : null;
  const books = useMemo(() => openSearchedBooks(library), [library]);
  const scope = useMemo(() => ({ books, book }), [books, book]);
  const search = useSlicedSearch(SEARCH, scope, words);
  const titles = useMemo(() => searchBookTitles(library, words, book), [library, words, book]);
  const answers = useMemo(
    (): readonly Answer[] => [
      ...titles.map((title) => ({ kind: 'title' as const, title })),
      ...search.hits.map((hit) => ({ kind: 'passage' as const, hit })),
    ],
    [titles, search.hits],
  );
  return (
    <Screen>
      <KeyboardRoom>
        <View style={[styles.fill, { paddingTop: top }]}>
          <PageHeader title="Chercher dans les livres" />
          <SearchField
            ref={field}
            value={typed}
            label="Chercher dans les livres"
            placeholder="Un mot, un titre, un auteur"
            onChange={setTyped}
            onClear={() => {
              setTyped('');
              field.current?.focus();
            }}
          />
          <FlatList
            testID="book-answers"
            data={answers}
            keyExtractor={makeKey}
            renderItem={({ item, index }) => (
              <>
                {index === titles.length && <SectionTitle>Dans le texte</SectionTitle>}
                {index === 0 && titles.length > 0 && <SectionTitle>Titres</SectionTitle>}
                <AnswerRow answer={item} library={library} words={words} typed={searched} />
              </>
            )}
            ListHeaderComponent={
              <View style={styles.head}>
                {opened !== null && <ReachChoice value={reach} onChange={setReach} />}
                {words.length > 0 && <Status search={search} />}
              </View>
            }
            contentContainerStyle={{ paddingBottom: SPACE[7] + bottom }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          />
        </View>
      </KeyboardRoom>
    </Screen>
  );
}

/** Le livre d'où l'on vient, ou tous. */
type Reach = 'one' | 'all';
const REACHES = [
  { value: 'one', label: 'Ce livre' },
  { value: 'all', label: 'Tous les livres' },
] as const;

function ReachChoice({
  value,
  onChange,
}: {
  readonly value: Reach;
  readonly onChange: (reach: Reach) => void;
}) {
  return (
    <View style={styles.reach}>
      <Segments label="Chercher dans" value={value} choices={REACHES} onChange={onChange} isCompact />
    </View>
  );
}

const countPassages = (count: number): string =>
  count === 0 ? 'Aucun passage' : count === 1 ? '1 passage' : `${count} passages`;

function describeSearch({ status, hits }: SlicedSearchState<BookPassageHit>): string {
  if (status === 'failed') return 'La recherche n’a pas pu finir.';
  if (status !== 'searching') return countPassages(hits.length);
  return hits.length === 0 ? 'Recherche…' : `Recherche… ${countPassages(hits.length)}`;
}

function Status({ search }: { readonly search: SlicedSearchState<BookPassageHit> }) {
  const sentence = describeSearch(search);
  return (
    <SpokenStatus sentence={sentence} style={styles.status}>
      <AppText type="small" family={FONT.text} tone="inkSoft" numerals="lining">
        {sentence}
      </AppText>
    </SpokenStatus>
  );
}

type AnswerRowProps = {
  readonly answer: Answer;
  readonly library: Library;
  readonly words: readonly string[];
  readonly typed: string;
};

function AnswerRow({ answer, library, words, typed }: AnswerRowProps) {
  if (answer.kind === 'title') return <TitleRow title={answer.title} words={words} />;
  const { book: id, chapter, line } = answer.hit;
  const book = readBook(library, id);
  const text = readLineText(readChapterLines(library, id, chapter)?.[line]);
  if (book === null || text === null) return null;
  return <PassageRow {...{ hit: answer.hit, book, text, words, typed }} />;
}

type TitleRowProps = { readonly title: BookTitle; readonly words: readonly string[] };

function TitleRow({ title: { book, chapter, title, place }, words }: TitleRowProps) {
  const router = useRouter();
  const open = () =>
    chapter === null
      ? router.navigate({ pathname: '/livre/[livre]', params: { livre: book } })
      : router.navigate(linkToBookPassage({ book, chapter, line: 0, start: 0 }));
  if (chapter === null) return <VerseEntry reference={title} text={place} onPress={open} />;
  // Les vieux traducteurs résument un chapitre en plusieurs phrases : son titre se montre comme un texte.
  const shown = cutExcerpt(title, findMatchPlace(title, words), words);
  return <VerseEntry reference={place} words={shown} onPress={open} />;
}

type PassageRowProps = Pick<AnswerRowProps, 'words' | 'typed'> & {
  readonly hit: BookPassageHit;
  readonly book: BookDocument;
  readonly text: string;
};

function PassageRow({ hit, book, text, words, typed }: PassageRowProps) {
  const router = useRouter();
  const start = findMatchPlace(text, words);
  return (
    <VerseEntry
      reference={nameInBook(book, hit.chapter)}
      words={cutExcerpt(text, start, words)}
      onPress={() => router.navigate(linkToBookPassage({ ...hit, start }, typed))}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { gap: SPACE[2] },
  reach: { paddingHorizontal: PAGE_MARGIN, paddingTop: SPACE[1] },
  status: { paddingHorizontal: SPACE[5], paddingTop: SPACE[2] },
});
