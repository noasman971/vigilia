import { useLocalSearchParams } from 'expo-router';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { readPassage, readVersesParam, type BibleParams } from './bible-address';
import { findNote, listMarkedBibles, MAX_MARKS, writeNote } from './bible-notes';
import { listSamePlaces } from './chapter-match';
import { NoteEditor } from './note-editor';
import { resolveOpening, type Opening } from './opening';
import { formatReference, joinVerses, pickVerses } from './reference';
import type { ReadVerse, Shelf } from './shelf';
import { changeBibleNotes, useBibleNotes } from './use-bible-notes';
import { useShelf } from './use-shelf';
import { showText } from './verse-runs';

/** Note du lecteur sur des versets. */
export function VerseNoteScreen() {
  const params = useLocalSearchParams<BibleParams>();
  const shelf = useShelf();
  const notes = useBibleNotes();
  const passage = readPassage(params);
  const opening = shelf && passage && resolveOpening(shelf, notes, passage);
  const verses =
    opening === null || !opening.isAsked
      ? []
      : pickVerses(
          opening.reading.readChapter(opening.book.id, opening.chapter),
          readVersesParam(params.versets),
        );
  if (shelf === null || opening === null || verses.length === 0) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title="Note" />}>
        <PageText>Ce verset n’est dans aucune Bible ouverte.</PageText>
      </ScrollPage>
    );
  }
  return <VerseNote shelf={shelf} opening={opening} verses={verses} />;
}

type VerseNoteProps = {
  readonly shelf: Shelf;
  readonly opening: Opening;
  readonly verses: readonly ReadVerse[];
};

function VerseNote({ shelf, opening, verses }: VerseNoteProps) {
  const notes = useBibleNotes();
  const { reading, book, chapter } = opening;
  const { language } = reading.bible;
  const numbers = verses.map(({ number }) => number);
  const { verses: places } = listSamePlaces(
    shelf,
    reading,
    book.id,
    chapter,
    listMarkedBibles(notes, book.id),
  );
  return (
    <NoteEditor
      title={formatReference(book, chapter, numbers)}
      passage={showText(joinVerses(verses, reading.readChapter(book.id, chapter)), language)}
      language={language}
      former={findNote(notes, places, numbers)?.text ?? null}
      isFull={notes.marks.length >= MAX_MARKS}
      keep={(typed) => changeBibleNotes((current) => writeNote(current, places, numbers, typed, Date.now()))}
    />
  );
}
