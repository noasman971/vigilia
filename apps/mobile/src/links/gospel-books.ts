/** Livres qui commentent l'évangile d'un jour, d'après le titre de leurs chapitres. Pur. */
import type { CommentedPassage } from '@vigilia/content-schema';
import type { BookId, Library } from '../library/library-types.ts';
import { readVerseRanges } from '../screens/gospel/bible-gospel.ts';
import type { CommentingPlace } from './chapter-links.ts';
import { readBibleLinks, readBookLinks } from './link-tables.ts';

type Documents = Pick<Library, 'readDocument'> | null;
type Verses = { readonly chapter: number; readonly first: number; readonly last: number };

/** Vrai si le passage commenté a au moins un de ces versets. Sans fin sûre, son premier verset seul compte. */
function meets({ from, to }: CommentedPassage, { chapter, first, last }: Verses): boolean {
  const [endChapter, endVerse] = to ?? from;
  const isBefore = endChapter < chapter || (endChapter === chapter && endVerse !== null && endVerse < first);
  const isAfter = from[0] > chapter || (from[0] === chapter && from[1] > last);
  return !isBefore && !isAfter;
}

/** @param gospel Livre, et référence : « Saint Matthieu 5, 43-48; 6, 1-4 ». */
export function listBooksOnGospel(
  library: Documents,
  { book, reference }: { readonly book: BookId; readonly reference: string },
): readonly CommentingPlace[] {
  const ranges = readVerseRanges(reference) ?? [];
  const found = new Map<string, CommentingPlace>();
  for (const range of ranges) {
    for (const [id, chapter] of readBibleLinks(library, book, range.chapter)?.comments ?? []) {
      const passage = readBookLinks(library, id, chapter)?.comments;
      if (passage !== undefined && meets(passage, range))
        found.set(`${id}/${chapter}`, { book: id, chapter });
    }
  }
  return [...found.values()];
}
