import type { BookDocument } from '@vigilia/content-schema';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { createLinePlaces, type LinePlaces } from '../../books/line-places';
import { findPlace, keepPlace } from '../../books/reading-place';
import { preferences } from '../../preferences/store';

type OpenedChapter = {
  readonly id: string;
  readonly book: BookDocument;
  readonly chapter: string;
  readonly lineCount: number;
};

type ChapterPlace = {
  readonly places: LinePlaces;
  /** À appeler quand la page s'arrête. */
  readonly keep: () => void;
};

/**
 * Place dans le chapitre ouvert : celle qu'on y a laissée, sinon son début. Gardée quand la page vient devant, à chaque arrêt, et
 * quand l'app passe derrière une autre : le téléphone peut la fermer sans prévenir. Un chapitre resté sous un autre se tait.
 */
export function useChapterPlace({ id, book, chapter, lineCount }: OpenedChapter): ChapterPlace {
  const [start] = useState(() => {
    const place = findPlace(preferences, id, book);
    const isHere = place !== null && place.chapter === chapter && place.line < lineCount;
    return isHere ? { line: place.line, part: place.part } : { line: 0, part: 0 };
  });
  const [places] = useState(() => createLinePlaces(start));
  // iOS dit aussi « arrêtée » à la page qu'une autre recouvre.
  const isInFront = useRef(false);
  const keep = useCallback(() => {
    const top = isInFront.current ? places.readTop() : null;
    if (top !== null) keepPlace(preferences, id, { chapter, ...top });
  }, [places, id, chapter]);
  useFocusEffect(
    useCallback(() => {
      isInFront.current = true;
      keepPlace(preferences, id, { chapter, ...(places.readTop() ?? start) });
      const appState = AppState.addEventListener('change', (state) => {
        if (state !== 'active') keep();
      });
      return () => {
        isInFront.current = false;
        appState.remove();
      };
    }, [places, keep, id, chapter, start]),
  );
  return { places, keep };
}
