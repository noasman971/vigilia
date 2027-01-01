import { useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { linkToBookPassage } from '../../books/book-address';
import { isSummaryTitle, listBooks } from '../../books/book-texts';
import { prepareBookTitles, searchBookTitles, type BookTitle } from '../../books/search-books';
import { prepareWhenFree } from '../../device/free-time';
import { useBookLibrary } from '../../library/library-context';
import { readSearchedWords } from '../../search/word-match';
import { SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';

/** Titres montrés ici ; les autres sont dans la recherche des livres. */
const SHOWN = 5;

/** Un titre qui résume tout un chapitre remplirait l'écran : son début suffit. */
const shorten = (title: string): string =>
  isSummaryTitle(title) ? `${title.slice(0, title.lastIndexOf(' ', 110))}…` : title;

/** Relève les titres des livres dès que l'écran s'ouvre et que le téléphone est libre. */
export function usePreparedBookTitles(): void {
  const library = useBookLibrary();
  useEffect(() => (library === null ? undefined : prepareWhenFree(prepareBookTitles(library))), [library]);
}

/** « Livres » : les titres qui ont ces mots, puis de quoi les chercher dans le texte. Rien sans la base des livres. */
export function BookTitles({ typed }: { readonly typed: string }) {
  const router = useRouter();
  const library = useBookLibrary();
  const titles = useMemo(
    () => searchBookTitles(library, readSearchedWords(typed, 'fr')).slice(0, SHOWN),
    [library, typed],
  );
  if (library === null || listBooks(library).length === 0) return null;
  const open = ({ book, chapter }: BookTitle) =>
    chapter === null
      ? router.navigate({ pathname: '/livre/[livre]', params: { livre: book } })
      : router.navigate(linkToBookPassage({ book, chapter, line: 0, start: 0 }));
  return (
    <View>
      <SectionTitle>Livres</SectionTitle>
      <RowGroup>
        {titles.map((title) => (
          <Row
            key={`${title.book} ${title.chapter ?? ''}`}
            title={shorten(title.title)}
            text={title.place}
            onPress={() => open(title)}
          />
        ))}
        <Row
          title="Chercher ce mot dans les livres"
          onPress={() => router.navigate({ pathname: '/livres/recherche', params: { mots: typed } })}
        />
      </RowGroup>
    </View>
  );
}
