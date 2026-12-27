import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ShelfBook } from '../../companion/texts';
import { useDevotions } from '../../companion/use-texts';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { WIDE_BUTTON } from '../../ui/button-line';
import { CoverHeader, PageText, ScrollPage } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';

/** Livres que l'app a déjà : le bouton les ouvre. */
const ADDRESSES: Readonly<Record<string, Href>> = {
  missel: '/messe',
  brev: '/office',
  f: { pathname: '/bible', params: { livre: 'jn', chapitre: '1', version: 'fillion' } },
  v: { pathname: '/bible', params: { livre: 'ps', chapitre: '1', version: 'vulgate' } },
};
/** Or d'une reliure : le titre, et le filet à l'intérieur du plat. */
const GILT = '#f1dfb4';
const GILT_LINE = '#f1dfb455';

/** « Livres » : une étagère, reliures de face. */
export function BooksScreen() {
  const devotions = useDevotions();
  const [chosen, setChosen] = useState<ShelfBook | null>(null);
  const [isOpen, setOpen] = useState(false);
  const router = useRouter();
  const address = chosen === null ? undefined : ADDRESSES[chosen.id];
  return (
    <>
      <ScrollPage bottom="alone" isFullBleed>
        <CoverHeader title="Livres" gravure="livres" focus={[50, 45]} ground={useSectionGround('red')} />
        {devotions === null ? (
          <PageText>Les livres ne sont pas dans cette version de l’app.</PageText>
        ) : (
          <View style={styles.shelf}>
            {devotions.shelf.map((book) => (
              <Binding
                key={book.id}
                book={book}
                onPress={() => {
                  setChosen(book);
                  setOpen(true);
                }}
              />
            ))}
          </View>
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

function Binding({ book, onPress }: { readonly book: ShelfBook; readonly onPress: () => void }) {
  return (
    <Touchable
      accessibilityLabel={`${book.title}, ${book.detail}`}
      onPress={onPress}
      style={[styles.binding, { backgroundColor: book.color }]}
    >
      <View style={styles.spine} />
      <View style={styles.line}>
        <AppText type="tab" family={FONT.touchStrong} style={styles.gilt}>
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
  shelf: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: SPACE[4],
    rowGap: SPACE[4],
    paddingHorizontal: SPACE[4],
    paddingTop: SPACE[5],
  },
  binding: {
    flexBasis: '28%',
    flexGrow: 1,
    aspectRatio: 3 / 4.3,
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
    margin: 7,
    paddingHorizontal: SPACE[1],
    paddingVertical: SPACE[2],
    borderWidth: STROKE.hair,
    borderColor: GILT_LINE,
    borderRadius: 3,
  },
  gilt: { color: GILT, textAlign: 'center' },
  sheet: { gap: SPACE[4] },
  button: { flexDirection: 'row' },
});
