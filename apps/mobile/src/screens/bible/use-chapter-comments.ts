import { useMemo } from 'react';
import { useDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';
import {
  chooseCommentator,
  hasCommentaries,
  readCommentaryBook,
  readCommentaryChapter,
} from './commentators';
import type { Opening } from './opening';

export type ChapterComments = {
  readonly isAvailable: boolean;
  /** Versets que le commentateur choisi explique. */
  readonly verses: ReadonlySet<number>;
  readonly hasIntroduction: boolean;
  /** Sommaire du chapitre, si l'édition en donne un. */
  readonly title: string | null;
};

const NONE: ChapterComments = {
  isAvailable: false,
  verses: new Set(),
  hasIntroduction: false,
  title: null,
};

/** Ce que le commentateur choisi dit du chapitre ouvert. */
export function useChapterComments({ book, chapter }: Opening): ChapterComments {
  const library = useLibrary();
  const { commentator: chosen } = useDiary();
  return useMemo(() => {
    if (!hasCommentaries(library)) return NONE;
    const commentator = chosen === 'peres' ? chooseCommentator(chosen, book.id) : chosen;
    if (commentator === null) return { ...NONE, isAvailable: true };
    const own = readCommentaryBook(library, commentator, book.id);
    const notes = readCommentaryChapter(library, commentator, book.id, chapter);
    return {
      isAvailable: true,
      verses: new Set(Object.keys(notes ?? {}).map(Number)),
      hasIntroduction: commentator === 'fillion' || (own?.introduction.length ?? 0) > 0,
      title:
        commentator === 'fillion' ? null : ((own?.titles[chapter] ?? null)?.replace(/[⟦⟧]/gu, '') ?? null),
    };
  }, [library, chosen, book.id, chapter]);
}
