import { useEffect, useState } from 'react';
import { searchBible, type VerseHit } from './search-bible';
import type { Reading } from './shelf';

export type BibleSearchState = {
  /** `searching` : la liste grandit encore. */
  readonly status: 'idle' | 'searching' | 'done' | 'failed';
  readonly hits: readonly VerseHit[];
};

const IDLE: BibleSearchState = { status: 'idle', hits: [] };
/** Attente après la dernière lettre tapée, en ms. */
const TYPING_PAUSE = 220;
/** Travail d'une traite, en ms : moins qu'une image. */
const SLICE = 9;
/** Temps entre deux mises à jour de la liste, en ms. */
const REFRESH = 350;

/** Cherche par tranches ; appelle `publish` de temps en temps, puis à la fin. @returns De quoi abandonner. */
function runSearch(
  reading: Reading,
  words: readonly string[],
  publish: (state: BibleSearchState) => void,
): () => void {
  const packets = searchBible(reading, words);
  const found: VerseHit[] = [];
  let shownAt = 0;
  let timer = setTimeout(work, TYPING_PAUSE);
  function work() {
    const end = Date.now() + SLICE;
    try {
      do {
        const packet = packets.next();
        if (packet.done === true) return publish({ status: 'done', hits: found });
        found.push(...packet.value);
      } while (Date.now() < end);
    } catch (error) {
      console.warn('Recherche dans la Bible arrêtée.', error);
      return publish({ status: 'failed', hits: [...found] });
    }
    if (found.length > 0 && Date.now() - shownAt > REFRESH) {
      shownAt = Date.now();
      publish({ status: 'searching', hits: [...found] });
    }
    timer = setTimeout(work, 0);
  }
  return () => clearTimeout(timer);
}

/** Versets d'une Bible qui ont tous ces mots. Une recherche nouvelle abandonne la précédente. */
export function useBibleSearch(reading: Reading | null, words: readonly string[]): BibleSearchState {
  const [answer, setAnswer] = useState<{ key: string; reading: Reading; state: BibleSearchState } | null>(
    null,
  );
  const key = words.join(' ');
  useEffect(() => {
    if (reading === null || key === '') return undefined;
    return runSearch(reading, key.split(' '), (state) => setAnswer({ key, reading, state }));
  }, [reading, key]);
  if (reading === null || key === '') return IDLE;
  // La réponse d'une recherche précédente ne se montre jamais sous les mots nouveaux.
  const isCurrent = answer?.key === key && answer.reading === reading;
  return isCurrent ? answer.state : { status: 'searching', hits: [] };
}
