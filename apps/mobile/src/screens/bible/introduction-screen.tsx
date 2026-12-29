import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';
import { isRecord } from '../../preferences/stored-json';
import { SPACE } from '../../theme/tokens';
import { BottomSheet } from '../../ui/bottom-sheet';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { linkToIntroduction, type IntroductionParams } from './bible-address';
import { layoutIntroduction, readPieces } from './commentary-text';
import { CommentaryView } from './commentary-view';
import {
  chooseCommentator,
  COMMENTATOR_WORDS,
  listGeneralIntroductions,
  readCommentaryBook,
  readCommentatorName,
} from './commentators';
import { nameBook } from './reference';

type General = { readonly t: string; readonly p: readonly string[]; readonly n?: unknown };

/** Note d'un livre, par son numéro : une phrase, ou son numéro puis sa phrase. */
function readNote(notes: unknown, number: number): string | null {
  if (!Array.isArray(notes)) return null;
  const note: unknown = notes[number - 1] ?? notes[number];
  const text: unknown = Array.isArray(note) ? note.at(-1) : note;
  return typeof text === 'string' ? text : null;
}

/** Introduction d'un livre par son commentateur, puis les introductions générales de Fillion. */
export function IntroductionScreen() {
  const { livre = 'jn', auteur, partie } = useLocalSearchParams<IntroductionParams>();
  const router = useRouter();
  const library = useLibrary();
  const { commentator: chosen } = useDiary();
  const commentator = readCommentatorName(auteur) ?? chooseCommentator(chosen, livre);
  const book = library?.books.find(({ id }) => id === livre) ?? null;
  const document = readCommentaryBook(library, commentator, livre);
  const own = document?.introduction ?? [];
  const [note, setNote] = useState<{ readonly number: number; readonly text: string } | null>(null);
  const [isNoteOpen, setNoteOpen] = useState(false);
  const books = (library?.books ?? []).map(({ id }) => id);
  const generals = listGeneralIntroductions(livre, books);
  const readGeneral = (name: string | undefined): General | null => {
    const document = name === undefined ? null : library?.readDocument(`introduction/${name}`);
    return isRecord(document) ? (document as General) : null;
  };
  // Un livre sans introduction de Fillion ouvre celle de sa partie de la Bible.
  const part = partie ?? (own.length === 0 && commentator === 'fillion' ? generals[0] : undefined);
  const general = readGeneral(part);
  const ownTitle = book === null ? 'Introduction' : `Introduction, ${nameBook(book)}`;
  const paragraphs = general === null ? own : general.p;
  const open = (next: string | undefined) => router.replace(linkToIntroduction(livre, commentator, next));
  const openNote = (number: number) => {
    const text = readNote(general === null ? document?.notes : general.n, number);
    if (text === null) return;
    setNote({ number, text });
    setNoteOpen(true);
  };
  return (
    <>
      <ScrollPage
        key={part ?? 'livre'}
        bottom="alone"
        header={<PageHeader title={general === null ? ownTitle : general.t} />}
      >
        <PageText
          isSoft
        >{`Par ${COMMENTATOR_WORDS[general === null ? commentator : 'fillion'].by}`}</PageText>
        <View style={styles.text}>
          <CommentaryView blocks={layoutIntroduction(paragraphs)} onCall={openNote} />
        </View>
        {commentator === 'fillion' && (
          <>
            <SectionTitle>Lire aussi</SectionTitle>
            <RowGroup>
              {general !== null && own.length > 0 && <Row title={ownTitle} onPress={() => open(undefined)} />}
              {generals
                .filter((name) => name !== part)
                .map((name) => {
                  const other = readGeneral(name);
                  return other === null ? null : (
                    <Row key={name} title={other.t} onPress={() => open(name)} />
                  );
                })}
            </RowGroup>
          </>
        )}
      </ScrollPage>
      <BottomSheet
        variant="half"
        visible={isNoteOpen}
        title={`Note ${note?.number ?? ''}`}
        onClose={() => setNoteOpen(false)}
      >
        <View style={styles.note}>
          <CommentaryView
            blocks={note === null ? [] : [{ isHeading: false, pieces: readPieces(note.text) }]}
          />
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: SPACE[5], paddingBottom: SPACE[4] },
  text: { paddingHorizontal: SPACE[5] + 2, paddingTop: SPACE[2] },
});
