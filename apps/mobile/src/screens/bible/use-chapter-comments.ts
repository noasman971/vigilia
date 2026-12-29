import { useMemo } from 'react';
import type { Commentator } from '../../companion/diary';
import { useDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';
import type { BibleId, Book } from '../../library/library-types';
import { listMarks, type CommentMark } from './comment-marks';
import {
  chooseCommentator,
  chooseIntroducer,
  chooseOpened,
  findCommentaryChapter,
  listCommentators,
  readCommentaryBook,
  readCommentaryChapter,
} from './commentators';
import type { ReadVerse } from './shelf';
import { useBibleNotes } from './use-bible-notes';
import { useShelf } from './use-shelf';

export type ChapterComments = {
  /** Vrai : un commentaire de cette app suit les versets de ce chapitre. */
  readonly isAvailable: boolean;
  /** Icônes, par le verset qu'elles suivent. */
  readonly marks: ReadonlyMap<number, CommentMark>;
  /** Versets qui portent une icône. */
  readonly verses: ReadonlySet<number>;
  /** Auteur de l'introduction du livre ; `null` : aucune. */
  readonly introducer: Commentator | null;
  /** Sommaire du chapitre, si l'édition en donne un. */
  readonly title: string | null;
};

const NONE: ChapterComments = {
  isAvailable: false,
  marks: new Map(),
  verses: new Set(),
  introducer: null,
  title: null,
};

type OpenedChapter = {
  /** Bible qu'on lit : ses numéros ne sont pas toujours ceux du commentaire. Sans elle : ceux de la Vulgate. */
  readonly bible?: BibleId;
  readonly book: Book;
  readonly chapter: number;
};

/** Commentaires du chapitre ouvert : ceux des Pères dans un évangile, ailleurs ceux du commentateur choisi. */
export function useChapterComments(
  { bible, book: { id: book }, chapter }: OpenedChapter,
  verses: readonly ReadVerse[],
): ChapterComments {
  const library = useLibrary();
  const shelf = useShelf();
  const { commentator: chosen } = useDiary();
  const { areCommentsHidden = false } = useBibleNotes();
  return useMemo(() => {
    const opened = chooseOpened(library, chosen, book);
    if (opened === null) return NONE;
    const findChapter = (commentator: Commentator) =>
      findCommentaryChapter(shelf, commentator, { bible, book, chapter });
    // L'introduction parle du livre entier : elle reste, icônes ou non.
    const bare: ChapterComments = {
      ...NONE,
      isAvailable: listCommentators(library, book).some((commentator) => findChapter(commentator) !== null),
      introducer: chooseIntroducer(library, chosen, book),
    };
    if (chosen === null || areCommentsHidden) return bare;
    const marks = listMarks(
      readCommentaryChapter(library, opened, book, findChapter(opened)),
      opened,
      verses,
    );
    const own = chooseCommentator(chosen, book);
    const titled = findChapter(own);
    // Fillion ne donne pas de sommaires.
    const title =
      own === 'fillion' || titled === null ? null : readCommentaryBook(library, own, book)?.titles[titled];
    return {
      ...bare,
      marks,
      verses: new Set(marks.keys()),
      title: title?.replace(/[⟦⟧]/gu, '') ?? null,
    };
  }, [library, shelf, chosen, areCommentsHidden, bible, book, chapter, verses]);
}
