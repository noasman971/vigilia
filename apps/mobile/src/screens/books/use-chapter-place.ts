import type { BookDocument } from '@vigilia/content-schema';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { createLinePlaces, type LineInChapter, type LinePlaces } from '../../books/line-places';
import { findPlace, keepPlace } from '../../books/reading-place';
import { preferences } from '../../preferences/store';

type OpenedChapter = {
  readonly id: string;
  readonly book: BookDocument;
  readonly chapter: string;
  readonly lineCount: number;
  /** Où une liste demande d'ouvrir le chapitre ; `null` : à la place gardée. */
  readonly asked: LineInChapter | null;
};

type ChapterPlace = {
  readonly places: LinePlaces;
  /** Ligne où le chapitre s'ouvre. */
  readonly startLine: number;
  /** À appeler quand la page s'arrête. */
  readonly keep: () => void;
};

/**
 * Place dans le chapitre ouvert : celle qu'on y a laissée, sinon son début. Gardée quand la page vient devant, à chaque arrêt, et
 * quand l'app passe derrière une autre : le téléphone peut la fermer sans prévenir. Un chapitre resté sous un autre se tait. Un
 * passage ouvert depuis une liste aussi, si le livre est déjà commencé : on y jette un œil, sans perdre sa page.
 */
export function useChapterPlace({ id, book, chapter, lineCount, asked }: OpenedChapter): ChapterPlace {
  const [{ start, isVisit }] = useState(() => {
    const place = findPlace(preferences, id, book);
    if (asked !== null) return { start: asked, isVisit: place !== null };
    const isHere = place !== null && place.chapter === chapter && place.line < lineCount;
    return { start: isHere ? { line: place.line, part: place.part } : { line: 0, part: 0 }, isVisit: false };
  });
  const [places] = useState(() => createLinePlaces(start));
  // iOS dit aussi « arrêtée » à la page qu'une autre recouvre.
  const isInFront = useRef(false);
  const keep = useCallback(() => {
    const top = isInFront.current && !isVisit ? places.readTop() : null;
    if (top !== null) keepPlace(preferences, id, { chapter, ...top });
  }, [places, id, chapter, isVisit]);
  useFocusEffect(
    useCallback(() => {
      isInFront.current = true;
      if (!isVisit) keepPlace(preferences, id, { chapter, ...(places.readTop() ?? start) });
      const appState = AppState.addEventListener('change', (state) => {
        if (state !== 'active') keep();
      });
      return () => {
        isInFront.current = false;
        appState.remove();
      };
    }, [places, keep, id, chapter, start, isVisit]),
  );
  return { places, startLine: start.line, keep };
}
