import type { Opening } from './opening';
import { PassageShareSheet } from './passage-share-sheet';
import { formatReference, joinVerses, quoteVerses } from './reference';
import type { ReadVerse } from './shelf';

type ShareSheetProps = {
  readonly visible: boolean;
  readonly opening: Opening;
  readonly verses: readonly ReadVerse[];
  readonly onClose: () => void;
};

/** « Partager » des versets. */
export function ShareSheet({ visible, opening, verses, onClose }: ShareSheetProps) {
  const { reading, book, chapter } = opening;
  const numbers = verses.map(({ number }) => number);
  return (
    <PassageShareSheet
      {...{ visible, onClose }}
      text={joinVerses(verses, reading.readChapter(book.id, chapter))}
      name={formatReference(book, chapter, numbers)}
      source={reading.bible.name}
      credit={reading.bible.credit}
      message={quoteVerses(opening, verses)}
    />
  );
}
