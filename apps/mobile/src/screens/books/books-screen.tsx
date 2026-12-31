import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { isAncient, listBooks, nameHands, type ListedBook } from '../../books/book-texts';
import type { ShelfBook } from '../../companion/texts';
import { useDevotions } from '../../companion/use-texts';
import { useBookLibrary, useBookLibraryState, useLibrary } from '../../library/library-context';
import type { BibleId } from '../../library/library-types';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { WIDE_BUTTON } from '../../ui/button-line';
import { CoverHeader, PageText, ScrollPage } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { Touchable } from '../../ui/touchable';
import { isInstallStopped } from '../installation/install-notice';
import { BookSearchLink } from './book-search-link';
import { BooksNotice } from './missing-book';
import { BINDING, describeShelf, LINE, SHELF_GAP, SHELF_MARGIN, type Shelf } from './shelf-sizes';

/** Livres que l'app a déjà : le bouton les ouvre. */
const ADDRESSES: Readonly<Record<string, Href>> = {
  missel: '/messe',
  brev: '/office',
  f: { pathname: '/bible', params: { livre: 'jn', chapitre: '1', version: 'fillion' } },
  v: { pathname: '/bible', params: { livre: 'ps', chapitre: '1', version: 'vulgate' } },
};
/** Bible qu'un livre ouvre : sans elle, il n'est pas sur l'étagère. */
const BIBLES: Readonly<Record<string, BibleId>> = { f: 'fillion', v: 'vulgate' };
/** Or d'une reliure : le titre, et le filet à l'intérieur du plat. */
const GILT = '#f1dfb4';
const GILT_LINE = '#f1dfb455';

/** « Livres » : une étagère, reliures de face. */
export function BooksScreen() {
  const { shelf: allBooks } = useDevotions();
  const bibles = useLibrary()?.bibles ?? [];
  const readable = listBooks(useBookLibrary());
  const { state } = useBookLibraryState();
  const areAbsent = state.status !== 'installing' && !isInstallStopped(state);
  const shelf = allBooks.filter(({ id }) => {
    const needed = BIBLES[id];
    return needed === undefined || bibles.some((bible) => bible.id === needed);
  });
  const [chosen, setChosen] = useState<ShelfBook | null>(null);
  const [isOpen, setOpen] = useState(false);
  const router = useRouter();
  const address = chosen === null ? undefined : ADDRESSES[chosen.id];
  return (
    <>
      <ScrollPage bottom="alone" isFullBleed>
        <CoverHeader title="Livres" gravure="livres" focus={[50, 45]} ground={useSectionGround('red')} />
        <View style={styles.content}>
          <BooksNotice />
          {readable.length > 0 && <BookSearchLink />}
          {readable.length > 0 && <ReadableBooks books={readable} />}
          {areAbsent && shelf.length === 0 && readable.length === 0 && (
            <PageText>Les livres ne sont pas dans cette version de l’app.</PageText>
          )}
        </View>
        {shelf.length > 0 && (
          <BookShelf
            books={shelf}
            onChoose={(book) => {
              setChosen(book);
              setOpen(true);
            }}
          />
        )}
      </ScrollPage>
      <BottomSheet
        visible={isOpen}
        title={chosen === null ? 'Livre' : `${chosen.title} ${chosen.detail}`}
        variant="tall"
        onClose={() => setOpen(false)}
      >
        <View style={styles.sheet}>
          <AppText type="ui" family={FONT.text}>
            {chosen?.text ?? ''}
          </AppText>
          <View style={styles.button}>
            {address === undefined ? (
              <PillButton
                label="Pas encore dans l’app"
                isDisabled
                onPress={() => undefined}
                style={WIDE_BUTTON}
              />
            ) : (
              <PillButton
                isMain
                label="Ouvrir"
                onPress={() => {
                  setOpen(false);
                  router.navigate(address);
                }}
                style={WIDE_BUTTON}
              />
            )}
          </View>
        </View>
      </BottomSheet>
    </>
  );
}

/** « 1 livre », « 3 livres ». */
const countBooks = (count: number): string => `${count} livre${count > 1 ? 's' : ''}`;

/** Livres qui se lisent ici : leur titre, leur auteur et leur traducteur. Ceux des Pères de l'Église, et d'un auteur ancien inconnu, ont leur écran. */
function ReadableBooks({ books }: { readonly books: readonly ListedBook[] }) {
  const router = useRouter();
  const others = books.filter((book) => !isAncient(book));
  const fatherCount = books.length - others.length;
  return (
    <RowGroup>
      {fatherCount > 0 && (
        <Row
          title="Pères de l’Église"
          text={`${countBooks(fatherCount)}, rangé${fatherCount > 1 ? 's' : ''} par auteur`}
          onPress={() => router.navigate('/peres')}
        />
      )}
      {others.map((book) => (
        <Row
          key={book.id}
          title={book.title}
          text={nameHands(book)}
          onPress={() => router.navigate({ pathname: '/livre/[livre]', params: { livre: book.id } })}
        />
      ))}
    </RowGroup>
  );
}

type BookShelfProps = {
  readonly books: readonly ShelfBook[];
  readonly onChoose: (book: ShelfBook) => void;
};

function BookShelf({ books, onChoose }: BookShelfProps) {
  const { shape } = useAppTheme();
  const shelf = describeShelf(
    shape,
    books.map(({ title }) => title),
    PixelRatio.get(),
  );
  return (
    <View style={styles.shelf}>
      {books.map((book) => (
        <Binding key={book.id} book={book} shelf={shelf} onPress={() => onChoose(book)} />
      ))}
    </View>
  );
}

type BindingProps = { readonly book: ShelfBook; readonly shelf: Shelf; readonly onPress: () => void };

function Binding({ book, shelf, onPress }: BindingProps) {
  return (
    <Touchable
      accessibilityLabel={`${book.title}, ${book.detail}`}
      onPress={onPress}
      style={[styles.binding, { width: shelf.bookWidth, backgroundColor: book.color }]}
    >
      <View style={styles.spine} />
      <View style={styles.line}>
        <AppText type="tab" family={FONT.touchStrong} style={[styles.gilt, shelf.title]}>
          {book.title}
        </AppText>
        <AppText type="lead" family={FONT.signs} style={styles.gilt}>
          ✠
        </AppText>
        <AppText type="tab" family={FONT.text} style={styles.gilt}>
          {book.detail}
        </AppText>
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACE[5] },
  shelf: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    // Étirés, les livres d'une rangée qui passe à la ligne perdent leur proportion : React Native les mesure à nouveau sans elle.
    alignItems: 'flex-start',
    gap: SHELF_GAP,
    paddingHorizontal: SHELF_MARGIN,
    paddingTop: SPACE[5],
  },
  binding: {
    aspectRatio: BINDING.ratio,
    borderTopLeftRadius: RADIUS.small,
    borderBottomLeftRadius: RADIUS.small,
    borderTopRightRadius: 9,
    borderBottomRightRadius: 9,
    boxShadow: '0 5px 12px #00000044',
  },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, backgroundColor: '#00000044' },
  line: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    margin: LINE.margin,
    paddingHorizontal: LINE.side,
    paddingVertical: LINE.end,
    borderWidth: STROKE.hair,
    borderColor: GILT_LINE,
    borderRadius: 3,
  },
  gilt: { color: GILT, textAlign: 'center' },
  sheet: { gap: SPACE[4] },
  button: { flexDirection: 'row' },
});
