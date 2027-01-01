/** Recherche d'un écran. Ce que la personne tape reste dans le composant, et disparaît avec lui. */
import type { CalendarData } from '@vigilia/content-reader';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useContentState } from '../content/content-context';
import { computeRange } from '../liturgy/compute-range';
import type { AppEngine } from '../liturgy/engine';
import { useEngine } from '../liturgy/engine-context';
import { useToday } from '../liturgy/use-today';
import { createFormularyDates, listComingDates, type FormularyDates } from './date-of-file';
import type { OrdinaryIndex } from './ordinary';
import { parseSearchQuery } from './query';
import { useSearchSession } from './search-context';
import type { SearchOutcome, SearchState } from './types';

/** Pause dans la frappe avant de chercher, comme dans la Bible (`use-sliced-search.ts`). */
const TYPING_PAUSE_MS = 60;

type KnownDates = {
  readonly data: CalendarData;
  readonly today: string;
  readonly dates: FormularyDates;
  /** Jours pas encore lus, dans l'ordre. */
  readonly left: string[];
};

/** Dates déjà calculées : revenir à la recherche le même jour ne les refait pas, même si on l'avait quittée en chemin. */
let knownDates: KnownDates | null = null;

/** Dates des textes pour l'année qui vient, par tranches ; `null` si l'arrêt a été demandé. */
async function computeDates(
  data: CalendarData,
  engine: AppEngine,
  today: string,
  signal: { readonly aborted: boolean },
): Promise<KnownDates | null> {
  if (knownDates?.data !== data || knownDates.today !== today) {
    knownDates = { data, today, dates: createFormularyDates(), left: [...listComingDates(today)] };
  }
  const known = knownDates;
  const onDay = (date: string) => {
    known.left.shift();
    try {
      for (const mass of engine.plan(date).masses) {
        known.dates.addMass(date, mass, engine.mass(date, mass.massNumber));
      }
    } catch {
      // Un jour que le moteur refuse n'a pas de lien ; l'écran de ce jour, lui, dira l'erreur.
    }
  };
  return (await computeRange([...known.left], { signal, isBackground: true, onDay })) ? known : null;
}

/** Dates des textes, calculées seulement quand un écran de recherche est ouvert. */
function useFormularyDates(data: CalendarData | null): FormularyDates | null {
  const engine = useEngine();
  const today = useToday();
  const [known, setKnown] = useState(() => (knownDates?.left.length === 0 ? knownDates : null));
  useEffect(() => {
    if (data === null) return undefined;
    const signal = { aborted: false };
    void computeDates(data, engine, today, signal).then((computed) => {
      if (computed !== null && !signal.aborted) setKnown(computed);
    });
    return () => {
      signal.aborted = true;
    };
  }, [data, engine, today]);
  return known?.data === data && known.today === today ? known.dates : null;
}

/** Réponse, avec la frappe à laquelle elle répond. */
type Answer = { readonly typed: string; readonly outcome: SearchOutcome };

/**
 * Cherche ce que la personne tape, après une courte pause. À n'appeler que sous une base prête.
 * @param typed Contenu du champ, tel quel.
 * @param ordinary Prières de l'ordinaire ; `null` tant qu'elles ne sont pas prêtes.
 */
export function useSearch(typed: string, ordinary: OrdinaryIndex | null): SearchState {
  const session = useSearchSession();
  const status = useSyncExternalStore(session.subscribe, session.getStatus);
  const { state } = useContentState();
  const data = state.status === 'ready' ? state.content.data : null;
  const dates = useFormularyDates(data);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    const query = parseSearchQuery(typed);
    if (status !== 'ready' || data === null || dates === null || ordinary === null || query === null)
      return undefined;
    const signal = { aborted: false };
    const search = async () => {
      const outcome = await session.search(query, { data, dates, ordinary }, signal);
      if (!signal.aborted && outcome !== null) setAnswer({ typed, outcome });
    };
    const timer = setTimeout(() => void search(), TYPING_PAUSE_MS);
    return () => {
      signal.aborted = true;
      clearTimeout(timer);
    };
  }, [session, status, data, dates, ordinary, typed]);

  if (status === 'unavailable') return { status, retry: session.retry };
  if (status === 'preparing' || dates === null || ordinary === null) return { status: 'preparing' };
  if (parseSearchQuery(typed) === null) return { status, outcome: null, isSearching: false };
  return { status, outcome: answer?.outcome ?? null, isSearching: answer?.typed !== typed };
}
