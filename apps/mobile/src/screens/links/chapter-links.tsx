import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useBookLibrary } from '../../library/library-context';
import { listFathersOnChapter, listMassesOnChapter } from '../../links/chapter-links';
import { SPACE } from '../../theme/tokens';
import { Row, RowGroup } from '../../ui/rows';
import { linkToChapterFathers, linkToChapterMasses } from '../bible/bible-address';
import { placeOf, type Opening } from '../bible/opening';
import { useShelf } from '../bible/use-shelf';

const count = (total: number, one: string, many: string): string => `${total} ${total === 1 ? one : many}`;

/** Sous un chapitre de la Bible : les messes où il est lu, et les livres qui en parlent. Rien s'il n'y en a pas. */
export function ChapterLinks({ opening }: { readonly opening: Opening }) {
  const router = useRouter();
  const library = useBookLibrary();
  const shelf = useShelf();
  const { masses, fathers } = useMemo(() => {
    if (shelf === null) return { masses: 0, fathers: 0 };
    const { comments, citations } = listFathersOnChapter(library, shelf, opening);
    return {
      masses: listMassesOnChapter(library, shelf, opening).length,
      fathers: comments.length + citations.length,
    };
  }, [library, shelf, opening]);
  if (masses + fathers === 0) return null;
  const place = placeOf(opening);
  return (
    <View style={styles.links}>
      <RowGroup>
        {masses > 0 && (
          <Row
            title="Lu à la messe"
            text={count(masses, 'messe du missel de 1962', 'messes du missel de 1962')}
            onPress={() => router.navigate(linkToChapterMasses(place))}
          />
        )}
        {fathers > 0 && (
          <Row
            title="Chez les Pères"
            text={count(fathers, 'passage dans les livres', 'passages dans les livres')}
            onPress={() => router.navigate(linkToChapterFathers(place))}
          />
        )}
      </RowGroup>
    </View>
  );
}

const styles = StyleSheet.create({ links: { paddingBottom: SPACE[4] } });
