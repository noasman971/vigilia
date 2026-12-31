import type { BookDocument, BookLine } from '@vigilia/content-schema';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { linkToBookPassage } from '../../books/book-address';
import { areInText, joinPassages, type TextSpan } from '../../books/book-passages';
import { nameInBook, readBook, readChapterLines } from '../../books/book-texts';
import type { Library } from '../../library/library-types';
import { SPACE } from '../../theme/tokens';
import { RoundButton } from '../../ui/pills';
import { VerseEntry } from '../bible/verse-entry';
import { digestChapter, removeBookMark, type BookMark } from './book-notes';
import { changeBookNotes } from './use-book-notes';

/** Vrai si l'app a le chapitre de cette marque. */
export const isChapterHere = (library: Library | null, { book, chapter }: BookMark): boolean =>
  readBook(library, book) !== null && readChapterLines(library, book, chapter) !== null;

const listSpans = (mark: BookMark): readonly TextSpan[] =>
  mark.kind === 'highlight' ? [mark] : mark.kind === 'note' ? mark.spans : [];

/** Texte d'une marque ; `null` si le chapitre n'est plus celui où elle a été posée : ses places diraient d'autres mots. */
function readMarkedText(mark: BookMark, lines: readonly BookLine[]): string | null {
  const spans = listSpans(mark);
  const isSame = digestChapter(lines) === mark.edition && areInText(lines, spans);
  return isSame ? joinPassages(lines, spans) : null;
}

type KeptPassageProps = { readonly mark: BookMark; readonly library: Library };

/** Marque posée dans un livre, avec le texte du livre. */
export function KeptPassage({ mark, library }: KeptPassageProps) {
  const book = readBook(library, mark.book);
  const lines = readChapterLines(library, mark.book, mark.chapter);
  return book === null || lines === null ? null : <Passage {...{ mark, book, lines }} />;
}

type PassageProps = {
  readonly mark: BookMark;
  readonly book: BookDocument;
  readonly lines: readonly BookLine[];
};

function Passage({ mark, book, lines }: PassageProps) {
  const router = useRouter();
  const reference = nameInBook(book, mark.chapter);
  const text = readMarkedText(mark, lines);
  const { line, start } = (text === null ? undefined : listSpans(mark)[0]) ?? { line: 0, start: 0 };
  const open = () => router.navigate(linkToBookPassage({ ...mark, line, start, end: undefined }));
  if (mark.kind === 'bookmark') {
    return <VerseEntry reference={reference} text="Chapitre entier" onPress={open} />;
  }
  const kept = {
    ...(mark.kind === 'highlight' && { color: mark.color }),
    ...(mark.kind === 'note' && { note: mark.text }),
  };
  if (text !== null) {
    return <VerseEntry {...kept} reference={reference} words={[{ text, isMatch: false }]} onPress={open} />;
  }
  return (
    <View style={styles.lost}>
      <View style={styles.entry}>
        <VerseEntry {...kept} reference={reference} text="Texte introuvable" onPress={open} />
      </View>
      {/* Sans texte à toucher, rien d'autre ne l'ôterait. */}
      <RoundButton
        icon="close"
        label={`Ôter cette marque : ${reference}`}
        onPress={() => changeBookNotes((notes) => removeBookMark(notes, mark.id))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  lost: { flexDirection: 'row', alignItems: 'center', paddingRight: SPACE[2] },
  entry: { flex: 1 },
});
