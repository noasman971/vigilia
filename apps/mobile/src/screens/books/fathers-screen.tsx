import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { listBooks, listFathers, type ListedFather } from '../../books/book-texts';
import { useBookLibrary } from '../../library/library-context';
import { SPACE } from '../../theme/tokens';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { MissingBook } from './missing-book';

/** Pères de l'Église, du plus ancien au plus récent : leur nom, leur siège, leurs dates, et leurs livres. */
export function FathersScreen() {
  const fathers = listFathers(listBooks(useBookLibrary()));
  if (fathers.length === 0) {
    return <MissingBook>Les livres des Pères ne sont pas dans cette version de l’app.</MissingBook>;
  }
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Pères de l’Église" />}>
      {fathers.map((father) => (
        <FatherCard key={father.name} father={father} />
      ))}
    </ScrollPage>
  );
}

function FatherCard({ father: { name, see, dates, books } }: { readonly father: ListedFather }) {
  const router = useRouter();
  return (
    <View style={styles.father}>
      <SectionTitle>{name}</SectionTitle>
      <PageText isSoft>{`${see}, ${dates}.`}</PageText>
      <View style={styles.books}>
        <RowGroup>
          {books.map(({ id, title, translator }) => (
            <Row
              key={id}
              title={title}
              text={translator === null ? undefined : `Traduit par ${translator}`}
              onPress={() => router.navigate({ pathname: '/livre/[livre]', params: { livre: id } })}
            />
          ))}
        </RowGroup>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ father: { gap: SPACE[1] }, books: { paddingTop: SPACE[2] } });
