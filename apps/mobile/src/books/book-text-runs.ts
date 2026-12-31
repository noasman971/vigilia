/** Morceaux d'un alinéa, coupés aux mots cherchés. Aucun mot ne change. Pur. */
import { joinRuns, sliceRuns } from '../prayer-text/line-breaker.ts';
import type { PrayerRun } from '../prayer-text/runs.ts';
import { markWords } from '../search/word-match.ts';

/** Morceau d'un livre. `isFound` : un mot cherché. */
export type BookRun = PrayerRun & { readonly isFound?: boolean };

/** Marque les mots cherchés : plus gras, comme dans la liste des résultats. Une italique garde sa forme. */
export function markFoundRuns(runs: readonly PrayerRun[], words: readonly string[]): readonly BookRun[] {
  if (words.length === 0) return runs;
  let place = 0;
  return markWords(joinRuns(runs), words, 'fr').flatMap(({ text, isMatch }): readonly BookRun[] => {
    const slices = sliceRuns(runs, place, place + text.length);
    place += text.length;
    if (!isMatch) return slices;
    return slices.map((run) => ({
      ...run,
      face: run.face === 'regular' ? 'semiBold' : run.face,
      isFound: true,
    }));
  });
}
