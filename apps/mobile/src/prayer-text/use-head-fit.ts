import { useState } from 'react';
import type { TextLayoutEvent } from 'react-native';

/** Largeur rendue à chaque essai, et nombre d'essais avant de renoncer. */
const STEP = 0.06;
const MAX_ATTEMPTS = 3;

/**
 * Garde des lignes coupées par le calcul. Le réglage « Texte en gras » d'Android élargit les lettres : une
 * ligne calculée peut alors en faire deux. On recommence avec des lignes plus courtes, puis on renonce.
 */
export function useHeadFit() {
  const [attempt, setAttempt] = useState(0);
  return {
    /** Part de la largeur à remplir. */
    fit: 1 - attempt * STEP,
    hasGivenUp: attempt > MAX_ATTEMPTS,
    /** À poser sur chaque ligne calculée. */
    checkHeadLine: ({ nativeEvent }: TextLayoutEvent) => {
      if (nativeEvent.lines.length > 1) setAttempt(attempt + 1);
    },
  };
}
