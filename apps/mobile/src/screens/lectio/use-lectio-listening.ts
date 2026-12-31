import { useMemo } from 'react';
import type { ReadingPlan } from '../../companion/lectio-plan';
import type { Passage } from '../../companion/texts';
import { useDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';
import type { BookId } from '../../library/library-types';
import { useListening, type Listening } from '../../listening/use-listening';
import { listMeditationUnits, listPassageUnits } from './lectio-listening';

/** La Bible du plan ; elle est en français. */
function useChapterReader({ bible }: ReadingPlan) {
  const library = useLibrary();
  return useMemo(
    () => (book: BookId, chapter: number) => library?.readChapter(bible, book, chapter) ?? [],
    [library, bible],
  );
}

/** Écoute du passage à lire. */
export function usePassageListening(plan: ReadingPlan, day: number, passages: readonly Passage[]): Listening {
  const readChapter = useChapterReader(plan);
  const units = useMemo(() => listPassageUnits(passages, readChapter), [passages, readChapter]);
  const name = passages.map(({ book, first }) => `${book}${first}`).join();
  return useListening({ id: `lectio/${day}/${name}`, language: 'fr', units });
}

/** Écoute de la méditation : les versets gardés, puis les trois questions. */
export function useMeditationListening(plan: ReadingPlan, day: number): Listening {
  const readChapter = useChapterReader(plan);
  const { lectio } = useDiary();
  const units = listMeditationUnits(lectio.kept[day] ?? [], readChapter);
  return useListening({ id: `lectio/${day}/mediter`, language: 'fr', units });
}
