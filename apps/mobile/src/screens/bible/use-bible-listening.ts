import { useMemo } from 'react';
import type { ListenedText } from '../../listening/player';
import { formatVerseKey, listVerseUnits } from '../../listening/spoken-text';
import { useListening, type Listening } from '../../listening/use-listening';
import { findNeighbour, type Opening } from './opening';

/** Nom du chapitre ouvert, dans la clé de ses versets. */
export const VERSE_PLACE = 'verset';

type Neighbour = NonNullable<ReturnType<typeof findNeighbour>>;

type BibleListeningOptions = {
  readonly opening: Opening;
  /** Verset en haut de l'écran ; `null` : le début du chapitre. */
  readonly readTopVerse: () => number | null;
  readonly onOpen: (next: Neighbour) => void;
};

const nameChapterText = (bible: string, book: string, chapter: number): string =>
  `bible/${bible}/${book}/${chapter}`;

/** Écoute du chapitre ouvert, dans sa langue ; le suivant s'enchaîne, d'un livre à l'autre. La seconde Bible ne se lit pas. */
export function useBibleListening({ opening, readTopVerse, onOpen }: BibleListeningOptions): Listening {
  const { reading, book, chapter } = opening;
  const { id: bible, language } = reading.bible;
  const units = useMemo(
    () => listVerseUnits(VERSE_PLACE, reading.readChapter(book.id, chapter)),
    [reading, book.id, chapter],
  );
  const next = findNeighbour(opening, 1);
  const text: ListenedText = {
    ...{ id: nameChapterText(bible, book.id, chapter), language, units },
    next: next && { id: nameChapterText(bible, next.book.id, next.chapter), open: () => onOpen(next) },
  };
  return useListening(text, () => {
    const verse = readTopVerse();
    return verse === null ? null : formatVerseKey(VERSE_PLACE, verse);
  });
}
