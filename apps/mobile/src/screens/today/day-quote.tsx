import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { linkToBookPassage } from '../../books/book-address';
import { describeCardCredit, describeSource, quotePassage } from '../../books/book-passages';
import { nameInBook, readBookCredit } from '../../books/book-texts';
import { useBookLibrary } from '../../library/library-context';
import { readDailyQuote, type DailyQuote } from '../../links/daily-quote';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { protectFrenchSpacing } from '../../ui/french-spacing';
import { SectionTitle } from '../../ui/page';
import { Touchable } from '../../ui/touchable';
import { PassageShareSheet } from '../bible/passage-share-sheet';

/** « Parole d'un Père » : la même pour tous ce jour-là. Rien sans la base des livres. */
export function DayQuote({ date }: { readonly date: string }) {
  const library = useBookLibrary();
  const quote = readDailyQuote(library, date);
  if (quote === null) return null;
  return <Quote quote={quote} credit={readBookCredit(library, quote.passage.book)} />;
}

type QuoteProps = {
  readonly quote: DailyQuote;
  /** Ce que la licence demande de dire avec le passage. */
  readonly credit: string;
};

/** Entre guillemets, sauf un passage qui a déjà les siens. */
const quoteText = (text: string): string => (/[«»]/u.test(text) ? text : `« ${text} »`);

function Quote({ quote: { book, passage, text }, credit }: QuoteProps) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [isSharing, setSharing] = useState(false);
  const source = describeSource(book, passage.chapter, credit);
  return (
    <>
      <SectionTitle>Parole d’un Père</SectionTitle>
      <View style={styles.quote}>
        <Touchable onPress={() => router.navigate(linkToBookPassage(passage))} style={styles.words}>
          <AppText type="lead" family={FONT.text} style={styles.centered}>
            {protectFrenchSpacing(quoteText(text))}
          </AppText>
          <AppText type="label" family={FONT.touchStrong} style={[styles.centered, styles.author]}>
            {book.author}
          </AppText>
          <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
            {nameInBook(book, passage.chapter)}
          </AppText>
        </Touchable>
        <Touchable
          accessibilityLabel="Partager cette parole"
          onPress={() => setSharing(true)}
          style={[styles.link, { borderColor: colors.rubric }]}
        >
          <AppText type="label" family={FONT.touch}>
            Partager
          </AppText>
        </Touchable>
      </View>
      <PassageShareSheet
        visible={isSharing}
        text={text}
        name={source.author}
        source={source.title}
        credit={describeCardCredit(source)}
        message={quotePassage(text, source)}
        onClose={() => setSharing(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  quote: { alignItems: 'center', gap: SPACE[2], paddingHorizontal: SPACE[6] },
  words: { alignItems: 'center', gap: SPACE[1] },
  centered: { textAlign: 'center' },
  author: { paddingTop: SPACE[2] },
  link: { borderBottomWidth: STROKE.contour },
});
