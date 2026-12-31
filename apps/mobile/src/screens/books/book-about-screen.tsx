import type { BookCorrection, BookDocument } from '@vigilia/content-schema';
import { Linking, StyleSheet, View } from 'react-native';
import { describeMisprint, nameHands, readBookRights } from '../../books/book-texts';
import { useBookLibrary } from '../../library/library-context';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Fold } from '../../ui/fold';
import { formatLongDate } from '../../ui/liturgical-words';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { RowGroup } from '../../ui/rows';
import { Touchable } from '../../ui/touchable';
import { MISSING, MissingBook } from './missing-book';
import { useBook } from './use-book';

/** « À propos de ce livre » : d'où vient le texte, sous quelle licence, et en quoi il n'est pas le livre imprimé. */
export function BookAboutScreen({ id }: { readonly id: string }) {
  const book = useBook(id);
  return book === null ? <MissingBook>{MISSING.book}</MissingBook> : <BookAbout id={id} book={book} />;
}

const endSentence = (text: string): string => (/[.!?]$/u.test(text) ? text : `${text}.`);
/** « 29 décembre 2026 » : le jour de la semaine n'apprend rien ici. */
const nameDate = (date: string): string => formatLongDate(date).replace(/^\S+ /u, '');

function BookAbout({ id, book }: { readonly id: string; readonly book: BookDocument }) {
  const rights = readBookRights(useBookLibrary(), id);
  const { edition, date, url, otherSources = [], histories } = book;
  const { notices = [], leftOut, misprints, corrections = [] } = book;
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="À propos de ce livre" />}>
      <SectionTitle>{book.title}</SectionTitle>
      <View style={styles.lines}>
        <PageText>{`${endSentence(nameHands(book))} ${endSentence(edition)}`}</PageText>
        <PageText>{`Texte pris le ${nameDate(date)}.`}</PageText>
        <SourceLink url={url}>Ouvrir la page de la source</SourceLink>
        {otherSources.map((source) => (
          <SourceLink key={source.url} url={source.url}>
            {`Ouvrir la page de la source : ${source.of}`}
          </SourceLink>
        ))}
        {histories.map((history) => (
          <SourceLink key={history.url} url={history.url}>
            {history.of === null ? 'Voir qui a transcrit ce texte' : `Voir qui a transcrit : ${history.of}`}
          </SourceLink>
        ))}
      </View>
      {notices.length > 0 && (
        <>
          <SectionTitle>À savoir</SectionTitle>
          <Lines lines={notices} />
        </>
      )}
      {rights !== null && (
        <>
          <SectionTitle>Licence</SectionTitle>
          <View style={styles.lines}>
            <PageText>{endSentence(rights.license)}</PageText>
            {rights.toProve !== null && (
              <PageText>{`Reste à vérifier : ${endSentence(rights.toProve)}`}</PageText>
            )}
          </View>
        </>
      )}
      {leftOut.length > 0 && (
        <>
          <SectionTitle>Ce qui n’y est pas</SectionTitle>
          <Lines lines={leftOut} />
        </>
      )}
      {misprints.length > 0 && (
        <>
          <SectionTitle>Fautes d’impression corrigées</SectionTitle>
          <View style={styles.lines}>
            <PageText>
              La source a corrigé ces mots du livre imprimé. L’app montre les mots corrigés.
            </PageText>
            <Lines lines={misprints.map(describeMisprint)} />
          </View>
        </>
      )}
      {corrections.length > 0 && (
        <>
          <SectionTitle>Fautes de copie corrigées</SectionTitle>
          <View style={styles.lines}>
            <PageText>
              La source a mal copié ces mots. Vigilia les a corrigés en regardant l’image du livre imprimé.
            </PageText>
            <Corrections corrections={corrections} />
          </View>
        </>
      )}
    </ScrollPage>
  );
}

function SourceLink({ url, children }: { readonly url: string; readonly children: string }) {
  return (
    <Touchable
      accessibilityRole="link"
      onPress={() => void Linking.openURL(url).catch(() => undefined)}
      style={styles.link}
    >
      <AppText type="ui" family={FONT.text} style={styles.underlined}>
        {children}
      </AppText>
    </Touchable>
  );
}

/** Au-delà, la liste attend qu'on la demande : un livre lu à la machine en a cinq cents. */
const SHORT_LIST = 20;
/** Autant à la fois, pas plus : un livre en a trois mille, et l'écran se figeait à les montrer ensemble. */
const SLICE = 200;

function Corrections({ corrections }: { readonly corrections: readonly BookCorrection[] }) {
  const lines = corrections.map(
    ({ copied, shown, page }) => `« ${copied} », corrigé en « ${shown} », page ${page}`,
  );
  if (corrections.length <= SHORT_LIST) return <Lines lines={lines} />;
  const starts = Array.from({ length: Math.ceil(lines.length / SLICE) }, (_, index) => index * SLICE);
  return (
    <RowGroup>
      {starts.map((start) => (
        <CorrectionSlice key={start} start={start} lines={lines.slice(start, start + SLICE)} />
      ))}
    </RowGroup>
  );
}

function CorrectionSlice({ start, lines }: { readonly start: number; readonly lines: readonly string[] }) {
  return (
    <Fold title={`Corrections ${start + 1} à ${start + lines.length}`}>
      <View style={[styles.lines, styles.folded]}>
        {lines.map((line, index) => (
          <AppText key={index} type="ui" family={FONT.text}>
            {line}
          </AppText>
        ))}
      </View>
    </Fold>
  );
}

function Lines({ lines }: { readonly lines: readonly string[] }) {
  return (
    <View style={styles.lines}>
      {lines.map((line, index) => (
        <PageText key={index}>{line}</PageText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  lines: { gap: SPACE[2] },
  folded: { paddingBottom: SPACE[4] },
  link: { alignSelf: 'flex-start', paddingHorizontal: SPACE[5] },
  underlined: { textDecorationLine: 'underline' },
});
