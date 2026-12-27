import { useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import type Svg from 'react-native-svg';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { shareImage } from '../../device/share-image';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { protectFrenchSpacing } from '../../ui/french-spacing';
import { Chips, PillButton } from '../../ui/pills';
import type { Opening } from './opening';
import { formatReference, joinVerses, quoteVerses } from './reference';
import type { ReadVerse } from './shelf';
import { CARD_SIZE, layoutVerseCard, type CardLook } from './verse-card';
import { VerseCardView } from './verse-card-view';

/** Hauteur de l'image dans la feuille, en part de l'écran, et au plus. */
const CARD_HEIGHT = { share: 0.43, most: 460 } as const;
const LOOKS: readonly { readonly value: CardLook; readonly label: string }[] = [
  { value: 'day', label: 'Claire' },
  { value: 'night', label: 'De nuit' },
];
const FAILURE = 'L’image n’a pas pu partir. Réessayez, ou envoyez le texte.';

type ShareSheetProps = {
  readonly visible: boolean;
  readonly opening: Opening;
  readonly verses: readonly ReadVerse[];
  readonly onClose: () => void;
};

/** « Partager » : le passage en image, claire ou de nuit, ou son texte seul. */
export function ShareSheet({ visible, opening, verses, onClose }: ShareSheetProps) {
  const { shape } = useAppTheme();
  const { isCardDark } = useDiary();
  const card = useRef<Svg>(null);
  const [hasFailed, setFailed] = useState(false);
  const { reading, book, chapter } = opening;
  const look: CardLook = isCardDark ? 'night' : 'day';
  const text = protectFrenchSpacing(`« ${joinVerses(verses, reading.readChapter(book.id, chapter))} »`);
  const name = formatReference(
    book,
    chapter,
    verses.map(({ number }) => number),
  );
  const layout = layoutVerseCard(text, name, look, reading.bible.credit);
  const height = Math.min(shape.height * CARD_HEIGHT.share, CARD_HEIGHT.most);

  const sendImage = () => {
    setFailed(false);
    card.current?.toDataURL(
      (base64) => {
        shareImage('Vigilia.png', base64).then(onClose, () => setFailed(true));
      },
      { width: CARD_SIZE.width, height: CARD_SIZE.height },
    );
  };
  const sendText = () =>
    void Share.share({ message: quoteVerses(opening, verses) }).then(onClose, () => undefined);
  return (
    <BottomSheet visible={visible} title="Partager" variant="tall" onClose={onClose}>
      {layout === null ? (
        <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
          Ce passage est trop long pour une image : il part en texte.
        </AppText>
      ) : (
        <>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`${text} ${name}`}
            style={styles.card}
          >
            <View style={styles.frame}>
              <VerseCardView
                ref={card}
                layout={layout}
                look={look}
                name={name}
                bible={reading.bible.name}
                height={height}
              />
            </View>
          </View>
          <View style={styles.looks}>
            <Chips
              label="Image"
              choices={LOOKS}
              value={look}
              onChange={(next) => changeDiary((diary) => ({ ...diary, isCardDark: next === 'night' }))}
            />
          </View>
        </>
      )}
      <View style={styles.buttons}>
        {layout !== null && (
          <PillButton isMain label="Envoyer l’image" onPress={sendImage} style={styles.button} />
        )}
        <PillButton label="Envoyer le texte" onPress={sendText} style={styles.button} />
      </View>
      {hasFailed && (
        <SpokenStatus isNews sentence={FAILURE}>
          <AppText type="small" family={FONT.text} style={styles.centered}>
            {FAILURE}
          </AppText>
        </SpokenStatus>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', paddingTop: SPACE[2], paddingBottom: SPACE[4] },
  frame: { borderRadius: 16, overflow: 'hidden', boxShadow: '0 6px 14px #0000001f' },
  looks: { alignItems: 'center' },
  buttons: { gap: SPACE[2] },
  button: { minHeight: 50 },
  centered: { textAlign: 'center', paddingVertical: SPACE[3] },
});
