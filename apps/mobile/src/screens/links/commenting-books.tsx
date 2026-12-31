import { useRouter } from 'expo-router';
import { nameHands, nameInBook, readBook } from '../../books/book-texts';
import { useBookLibrary } from '../../library/library-context';
import type { CommentingPlace } from '../../links/chapter-links';
import { Row, RowGroup } from '../../ui/rows';

/** Chapitres de livres à ouvrir : leur nom, et leur auteur. */
export function CommentingBooks({ places }: { readonly places: readonly CommentingPlace[] }) {
  const router = useRouter();
  const library = useBookLibrary();
  return (
    <RowGroup>
      {places.map(({ book: id, chapter }) => {
        const book = readBook(library, id);
        return book === null ? null : (
          <Row
            key={`${id} ${chapter}`}
            title={nameInBook(book, chapter)}
            text={nameHands(book)}
            onPress={() =>
              router.navigate({
                pathname: '/livre/[livre]/[chapitre]',
                params: { livre: id, chapitre: chapter },
              })
            }
          />
        );
      })}
    </RowGroup>
  );
}
