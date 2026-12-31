import { useLocalSearchParams, useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { Screen } from '../../ui/screen';
import { linkToPassage } from './bible-address';
import { BibleSearchField } from './bible-search-field';
import { LibraryNotice } from './library-notice';
import { placeOf, resolveOpening, type Opening } from './opening';
import { readReferenceRequest, type FoundPassage } from './reference-request';
import { formatReference } from './reference';
import { markWords, readSearchedWords } from '../../search/word-match';
import type { VerseHit } from './search-bible';
import { PSALTER_ID, selectReading, type Reading, type Shelf } from './shelf';
import { useBibleNotes } from './use-bible-notes';
import { useBibleSearch, type BibleSearchState } from './use-bible-search';
import { useShelf } from './use-shelf';
import { VerseEntry } from './verse-entry';
import { nameVersion } from './version-name';

/** Passages de la maquette, proposés avant de chercher ; numéros de la Vulgate. */
const FIRST_PASSAGES = [
  { title: 'Le Verbe s’est fait chair', language: 'fr', book: 'jn', chapter: 1, verse: 14 },
  { title: 'Les bergers à la crèche', language: 'fr', book: 'lc', chapter: 2, verse: 15 },
  { title: 'Le Seigneur est mon berger', language: 'fr', book: 'ps', chapter: 22, verse: 1 },
  { title: 'Miserere', language: 'la', book: 'ps', chapter: 50, verse: 1 },
  { title: 'Beati immaculati', language: 'la', book: 'ps', chapter: 118, verse: 1 },
] as const;

type OpenPassage = (opening: Pick<Opening, 'reading' | 'book' | 'chapter' | 'verse'>) => void;

const describeOpening = ({ book, chapter, verse }: FoundPassage): string =>
  formatReference(book, chapter, verse === null ? [] : [verse]);

/** Recherche dans la Bible qu'on lit : une référence, ou des mots. Rien n'est gardé. */
export function BibleSearchScreen() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const shelf = useShelf();
  const notes = useBibleNotes();
  const { mots } = useLocalSearchParams<{ mots?: string }>();
  const [typed, setTyped] = useState(mots ?? '');
  const searched = useDeferredValue(typed);
  const reading = shelf && selectReading(shelf, notes.bible);
  const request = useMemo(
    () => (reading === null ? null : readReferenceRequest(searched, reading)),
    [reading, searched],
  );
  const words =
    reading === null || request?.isReference === true
      ? []
      : readSearchedWords(searched, reading.bible.language);
  const search = useBibleSearch(reading, words);
  // Revient à l'onglet : l'empiler une seconde fois garderait deux Bibles.
  const open: OpenPassage = (opening) =>
    router.dismissTo(linkToPassage(placeOf({ ...opening, isAsked: true }), opening.verse));
  return (
    <Screen>
      <KeyboardRoom>
        <View style={[styles.fill, { paddingTop: top }]}>
          <PageHeader title="Chercher dans la Bible" />
          <BibleSearchField value={typed} onChange={setTyped} />
          {shelf !== null && reading !== null && (
            <FlatList
              data={search.hits}
              keyExtractor={({ book, chapter, verse }) => `${book}-${chapter}-${verse}`}
              renderItem={({ item }) => <Hit hit={item} reading={reading} words={words} onOpen={open} />}
              ListHeaderComponent={
                <View style={styles.answer}>
                  <Passages passages={request?.passages ?? []} reading={reading} onOpen={open} />
                  {request?.isReference === true && request.passages.length === 0 && (
                    <Status sentence={`Ce passage n’est pas dans ${describeBible(reading)}.`} />
                  )}
                  {words.length > 0 && <Status sentence={describeSearch(search, reading)} />}
                  {searched.trim() === '' && <FirstPassages shelf={shelf} onOpen={open} />}
                </View>
              }
              contentContainerStyle={{ paddingBottom: SPACE[7] + bottom }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            />
          )}
        </View>
      </KeyboardRoom>
    </Screen>
  );
}

/** « la Bible Fillion », « la Vulgate », « le psautier latin ». */
const describeBible = ({ bible }: Reading): string =>
  bible.id === PSALTER_ID ? 'le psautier latin' : `la ${bible.name}`;

const countVerses = (count: number): string =>
  count === 0 ? 'Aucun verset' : count === 1 ? '1 verset' : `${count} versets`;

function describeSearch({ status, hits }: BibleSearchState, { bible }: Reading): string {
  if (status === 'failed') return 'La recherche n’a pas pu finir.';
  if (status === 'searching')
    return hits.length === 0 ? 'Recherche…' : `Recherche… ${countVerses(hits.length)}`;
  return `${countVerses(hits.length)} (${nameVersion(bible)})`;
}

function Status({ sentence }: { readonly sentence: string }) {
  return (
    <SpokenStatus sentence={sentence} style={styles.status}>
      <AppText type="small" family={FONT.text} tone="inkSoft" numerals="lining">
        {sentence}
      </AppText>
    </SpokenStatus>
  );
}

type PassagesProps = {
  readonly passages: readonly FoundPassage[];
  readonly reading: Reading;
  readonly onOpen: OpenPassage;
};

/** Référence tapée : elle s'ouvre d'un appui. */
function Passages({ passages, reading, onOpen }: PassagesProps) {
  if (passages.length === 0) return null;
  return (
    <RowGroup>
      {passages.map((passage) => (
        <Row
          key={passage.book.id}
          title={`Ouvrir ${describeOpening(passage)}`}
          onPress={() => onOpen({ reading, ...passage })}
        />
      ))}
    </RowGroup>
  );
}

function FirstPassages({ shelf, onOpen }: { readonly shelf: Shelf; readonly onOpen: OpenPassage }) {
  const notes = useBibleNotes();
  const rows = FIRST_PASSAGES.flatMap(({ title, language, ...passage }) => {
    const opening = resolveOpening(shelf, notes, { bible: null, ...passage });
    if (opening === null || !opening.isAsked) return [];
    return [
      <Row
        key={title}
        title={title}
        titleLanguage={language}
        // Le premier verset d'un psaume peut être son titre : la référence reste celle qu'on cherche.
        text={describeOpening({ ...opening, verse: opening.verse ?? passage.verse })}
        onPress={() => onOpen(opening)}
      />,
    ];
  });
  return (
    <>
      <LibraryNotice />
      <SectionTitle>Passages</SectionTitle>
      <RowGroup>{rows}</RowGroup>
    </>
  );
}

type HitProps = {
  readonly hit: VerseHit;
  readonly reading: Reading;
  readonly words: readonly string[];
  readonly onOpen: OpenPassage;
};

function Hit({ hit, reading, words, onOpen }: HitProps) {
  const book = reading.books.find(({ id }) => id === hit.book);
  const verse = reading.readChapter(hit.book, hit.chapter).find(({ number }) => number === hit.verse);
  if (book === undefined || verse === undefined) return null;
  return (
    <VerseEntry
      reference={formatReference(book, hit.chapter, [hit.verse])}
      words={markWords(verse.text, words, reading.bible.language)}
      language={reading.bible.language}
      onPress={() => onOpen({ reading, book, chapter: hit.chapter, verse: hit.verse })}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  answer: { paddingBottom: SPACE[2] },
  status: { paddingHorizontal: SPACE[5], paddingTop: SPACE[2] },
});
