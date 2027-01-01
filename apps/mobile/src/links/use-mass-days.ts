import type { CalendarData } from '@vigilia/content-schema';
import { useEffect, useState } from 'react';
import { useContentState } from '../content/content-context';
import { computeRange } from '../liturgy/compute-range';
import { useEngine } from '../liturgy/engine-context';
import { useToday } from '../liturgy/use-today';
import { listComingDates } from '../search/date-of-file';
import { noteMassDays, type MassDay, type MassDays } from './mass-days';

type KnownDays = { readonly data: CalendarData; readonly today: string; readonly days: MassDays };

/** Déjà calculés : un autre chapitre, le même jour, ne les refait pas. */
let knownDays: KnownDays | null = null;

/** Prochain jour de chaque messe, par tranches ; `null` pendant le calcul. À n'appeler que sous une base prête. */
export function useMassDays(): MassDays | null {
  const engine = useEngine();
  const today = useToday();
  const { state } = useContentState();
  const data = state.status === 'ready' ? state.content.data : null;
  const [known, setKnown] = useState(knownDays);
  const isKnown = known !== null && known.data === data && known.today === today;
  useEffect(() => {
    if (isKnown || data === null) return undefined;
    const signal = { aborted: false };
    const days = new Map<string, MassDay>();
    const onDay = (date: string) => {
      try {
        noteMassDays(days, date, engine.plan(date).masses);
      } catch {
        // Un jour que le moteur refuse n'a pas de lien ; l'écran de ce jour, lui, dira l'erreur.
      }
    };
    const compute = async () => {
      if (!(await computeRange(listComingDates(today), { signal, isBackground: true, onDay }))) return;
      knownDays = { data, today, days };
      setKnown(knownDays);
    };
    void compute();
    return () => {
      signal.aborted = true;
    };
  }, [isKnown, data, today, engine]);
  return isKnown ? known.days : null;
}
