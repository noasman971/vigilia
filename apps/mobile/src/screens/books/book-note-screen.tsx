import type { BookDocument, BookLine } from '@vigilia/content-schema';
import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { readSpansParam, type BookNoteParams } from '../../books/book-address';
import { areInText, joinPassages, type TextSpan } from '../../books/book-passages';
import { nameInBook, readChapterLines } from '../../books/book-texts';
import { useBookLibrary } from '../../library/library-context';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { MAX_MARKS } from '../bible/bible-notes';
import { NoteEditor } from '../bible/note-editor';
import { digestChapter, findBookNote, writeBookNote } from './book-notes';
import { useBook } from './use-book';
import { changeBookNotes, useBookNotes } from './use-book-notes';

/** Note du lecteur sur un passage d'un livre. */
export function BookNoteScreen({ id }: { readonly id: string }) {
  const { chapitre, passages } = useLocalSearchParams<BookNoteParams>();
  const book = useBook(id);
  const chapter = typeof chapitre === 'string' ? chapitre : '';
  const lines = readChapterLines(useBookLibrary(), id, chapter);
  const spans = useMemo(() => readSpansParam(passages), [passages]);
  if (book === null || lines === null || !areInText(lines, spans)) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title="Note" />}>
        <PageText>Ce passage n’est pas dans les livres de l’app.</PageText>
      </ScrollPage>
    );
  }
  return <PassageNote {...{ id, book, chapter, lines, spans }} />;
}

type PassageNoteProps = {
  readonly id: string;
  readonly book: BookDocument;
  readonly chapter: string;
  readonly lines: readonly BookLine[];
  readonly spans: readonly TextSpan[];
};

function PassageNote({ id, book, chapter, lines, spans }: PassageNoteProps) {
  const notes = useBookNotes();
  const place = { book: id, chapter, edition: digestChapter(lines) };
  return (
    <NoteEditor
      title={nameInBook(book, chapter)}
      passage={joinPassages(lines, spans)}
      former={findBookNote(notes, place, spans)?.text ?? null}
      isFull={notes.marks.length >= MAX_MARKS}
      keep={(typed) => changeBookNotes((current) => writeBookNote(current, place, spans, typed, Date.now()))}
    />
  );
}
