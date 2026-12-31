import { useSlicedSearch, type SlicedSearch, type SlicedSearchState } from '../../search/use-sliced-search';
import { searchBible, type VerseHit } from './search-bible';
import type { Reading } from './shelf';

export type BibleSearchState = SlicedSearchState<VerseHit>;

const SEARCH: SlicedSearch<Reading, VerseHit> = {
  search: searchBible,
  failure: 'Recherche dans la Bible arrêtée.',
};

/** Versets d'une Bible qui ont tous ces mots. Une recherche nouvelle abandonne la précédente. */
export const useBibleSearch = (reading: Reading | null, words: readonly string[]): BibleSearchState =>
  useSlicedSearch(SEARCH, reading, words);
