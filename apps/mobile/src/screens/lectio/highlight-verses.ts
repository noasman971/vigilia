import type { BibleId, BookId } from '../../library/library-types';
import { toggleHighlight } from '../bible/bible-notes';
import { changeBibleNotes } from '../bible/use-bible-notes';

type Verse = { readonly book: BookId; readonly chapter: number; readonly verse: number };

/** Surligne en or, dans la Bible, les versets gardés d'une lectio. Un verset déjà surligné garde sa couleur. */
export function highlightVerses(bible: BibleId, verses: readonly Verse[]): void {
  for (const { book, chapter, verse } of verses) {
    changeBibleNotes((notes) => {
      const isPainted = notes.marks.some(
        (mark) =>
          mark.kind === 'highlight' && mark.book === book && mark.chapter === chapter && mark.verse === verse,
      );
      return isPainted
        ? notes
        : toggleHighlight(notes, [{ bible, book, chapter }], [verse], 'gold', Date.now());
    });
  }
}
