import { useEffect, useState } from 'react';
import { whenFree } from '../device/free-time';

export type SlicedSearchState<Hit> = {
  /** `searching` : la liste grandit encore. */
  readonly status: 'idle' | 'searching' | 'done' | 'failed';
  readonly hits: readonly Hit[];
};

/** Une recherche dans une source, un paquet après l'autre. À définir hors du composant. */
export type SlicedSearch<Source, Hit> = {
  /** Lit la source avant le premier mot, dès que l'écran s'ouvre : elle garde ce qu'elle a lu. */
  readonly prepare: (source: Source) => Iterator<unknown, unknown>;
  readonly search: (source: Source, words: readonly string[]) => Iterator<readonly Hit[], unknown>;
  /** Phrase de la console si elle s'arrête ; jamais les mots cherchés. */
  readonly failure: string;
};

/** Attente après la dernière lettre tapée, en ms : les lettres d'un mot tapé vite ne cherchent pas chacune. */
const TYPING_PAUSE = 60;
/** Travail d'une traite, en ms : moins qu'une image. */
const SLICE = 9;
/** Temps entre deux mises à jour de la liste, en ms. */
const REFRESH = 350;

/** Avance le temps d'une tranche. @returns Vrai si tout est fini. */
function runSlice<Packet>(packets: Iterator<Packet, unknown>, onPacket: (packet: Packet) => void): boolean {
  const end = Date.now() + SLICE;
  do {
    const packet = packets.next();
    if (packet.done === true) return true;
    onPacket(packet.value);
  } while (Date.now() < end);
  return false;
}

/** Prépare la source quand le téléphone est libre. Un échec se tait : la recherche le dira. @returns De quoi abandonner. */
function runPreparation(packets: Iterator<unknown, unknown>): () => void {
  let giveUp = whenFree(work);
  function work() {
    try {
      if (!runSlice(packets, () => undefined)) giveUp = whenFree(work);
    } catch {
      // Rien à dire tant que rien n'est cherché.
    }
  }
  return () => giveUp();
}

/** Cherche par tranches ; appelle `publish` de temps en temps, puis à la fin. @returns De quoi abandonner. */
function runSearch<Source, Hit>(
  { search, failure }: SlicedSearch<Source, Hit>,
  source: Source,
  words: readonly string[],
  publish: (state: SlicedSearchState<Hit>) => void,
): () => void {
  const packets = search(source, words);
  const found: Hit[] = [];
  let shownAt = 0;
  const pause = setTimeout(work, TYPING_PAUSE);
  let giveUp = () => clearTimeout(pause);
  function work() {
    try {
      const isDone = runSlice(packets, (packet) => found.push(...packet));
      if (isDone) return publish({ status: 'done', hits: found });
    } catch (error) {
      console.warn(failure, error);
      return publish({ status: 'failed', hits: [...found] });
    }
    if (found.length > 0 && Date.now() - shownAt > REFRESH) {
      shownAt = Date.now();
      publish({ status: 'searching', hits: [...found] });
    }
    giveUp = whenFree(work);
  }
  return () => giveUp();
}

/** Ce qui répond à tous ces mots, trouvé sans figer l'écran. Une recherche nouvelle abandonne la précédente. */
export function useSlicedSearch<Source, Hit>(
  searching: SlicedSearch<Source, Hit>,
  source: Source | null,
  words: readonly string[],
): SlicedSearchState<Hit> {
  const [answer, setAnswer] = useState<{
    readonly key: string;
    readonly source: Source;
    readonly state: SlicedSearchState<Hit>;
  } | null>(null);
  const key = words.join(' ');
  useEffect(
    () => (source === null ? undefined : runPreparation(searching.prepare(source))),
    [searching, source],
  );
  useEffect(() => {
    if (source === null || key === '') return undefined;
    return runSearch(searching, source, key.split(' '), (state) => setAnswer({ key, source, state }));
  }, [searching, source, key]);
  if (source === null || key === '') return { status: 'idle', hits: [] };
  // La réponse d'une recherche précédente ne se montre jamais sous les mots nouveaux.
  const isCurrent = answer?.key === key && answer.source === source;
  return isCurrent ? answer.state : { status: 'searching', hits: [] };
}
