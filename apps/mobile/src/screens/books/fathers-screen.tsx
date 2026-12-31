import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import {
  isAncient,
  listBooks,
  listFathers,
  type ListedBook,
  type ListedFather,
} from '../../books/book-texts';
import { useBookLibrary } from '../../library/library-context';
import { SPACE } from '../../theme/tokens';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { BookSearchLink } from './book-search-link';
import { MissingBook } from './missing-book';

/** Pères de l'Église, du plus ancien au plus récent : leur nom, leur siège, leurs dates, et leurs livres. À la fin, les livres dont l'auteur est inconnu. */
export function FathersScreen() {
  const books = listBooks(useBookLibrary()).filter(isAncient);
  const nameless = books.filter(({ ancient }) => ancient !== undefined);
  if (books.length === 0) {
    return <MissingBook>Les livres des Pères ne sont pas dans cette version de l’app.</MissingBook>;
  }
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Pères de l’Église" />}>
      <BookSearchLink />
      {listFathers(books).map((father) => (
        <FatherCard key={father.name} father={father} />
      ))}
      {nameless.length > 0 && <NamelessCard books={nameless} />}
    </ScrollPage>
  );
}

function FatherCard({ father: { name, see, dates, books } }: { readonly father: ListedFather }) {
  return (
    <View style={styles.father}>
      <SectionTitle>{name}</SectionTitle>
      <PageText isSoft>{`${see}, ${dates}.`}</PageText>
      <BookRows books={books} />
    </View>
  );
}

/** Livres de l'Église ancienne que personne n'a signés : l'app ne leur donne pas d'auteur. */
function NamelessCard({ books }: { readonly books: readonly ListedBook[] }) {
  return (
    <View style={styles.father}>
      <SectionTitle>Auteur inconnu</SectionTitle>
      <PageText isSoft>
        {books.length > 1
          ? 'Livres des premiers temps de l’Église, sans nom d’auteur.'
          : 'Livre des premiers temps de l’Église, sans nom d’auteur.'}
      </PageText>
      <BookRows books={books} />
    </View>
  );
}

const describeBook = ({ translator, ancient }: ListedBook): string | undefined => {
  const words = [
    ...(ancient === undefined ? [] : [ancient.written]),
    ...(translator === null ? [] : [`traduit par ${translator}`]),
  ].join('\u00a0; ');
  return words === '' ? undefined : `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

function BookRows({ books }: { readonly books: readonly ListedBook[] }) {
  const router = useRouter();
  return (
    <View style={styles.books}>
      <RowGroup>
        {books.map((book) => (
          <Row
            key={book.id}
            title={book.title}
            text={describeBook(book)}
            onPress={() => router.navigate({ pathname: '/livre/[livre]', params: { livre: book.id } })}
          />
        ))}
      </RowGroup>
    </View>
  );
}

const styles = StyleSheet.create({ father: { gap: SPACE[1] }, books: { paddingTop: SPACE[2] } });
