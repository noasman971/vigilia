import type { BookDocument } from '@vigilia/content-schema';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { readBook } from '../../books/book-texts';
import { findPlace } from '../../books/reading-place';
import { useBookLibrary } from '../../library/library-context';
import type { BookPlace } from '../../preferences/book-place';
import { preferences } from '../../preferences/store';

/** Livre de la bibliothèque ouverte ; `null` s'il n'y est pas. */
export const useBook = (id: string): BookDocument | null => readBook(useBookLibrary(), id);

/** Où l'on en est dans ce livre, relu chaque fois que l'écran revient : on a pu lire entre-temps. */
export function useCurrentPlace(id: string, book: BookDocument): BookPlace | null {
  const [place, setPlace] = useState(() => findPlace(preferences, id, book));
  useFocusEffect(useCallback(() => setPlace(findPlace(preferences, id, book)), [id, book]));
  return place;
}
