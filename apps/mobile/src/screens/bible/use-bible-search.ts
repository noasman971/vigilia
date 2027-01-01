import { useMemo } from 'react';
import { useSlicedSearch, type SlicedSearch, type SlicedSearchState } from '../../search/use-sliced-search';
import {
  openSearchedBible,
  prepareBible,
  searchBible,
  type SearchedBible,
  type VerseHit,
} from './search-bible';
import type { Reading } from './shelf';

export type BibleSearchState = SlicedSearchState<VerseHit>;

const SEARCH: SlicedSearch<SearchedBible, VerseHit> = {
  prepare: prepareBible,
  search: searchBible,
  failure: 'Recherche dans la Bible arrêtée.',
};

/** Versets d'une Bible qui ont tous ces mots. Une recherche nouvelle abandonne la précédente. */
export function useBibleSearch(reading: Reading | null, words: readonly string[]): BibleSearchState {
  const bible = useMemo(() => (reading === null ? null : openSearchedBible(reading)), [reading]);
  return useSlicedSearch(SEARCH, bible, words);
}
