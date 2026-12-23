/** Jours calculés pour les vues du calendrier. */
import { useEffect, useState } from 'react';
import { useContentState } from '../../content/content-context';
import { useEngine } from '../../liturgy/engine-context';
import {
  describeCalendarDay,
  loadCalendarMonth,
  type CalendarDay,
  type CalendarMonth,
} from './calendar-days';
import { addMonths } from './calendar-months';

/** Moteur et instantané du calendrier : les deux viennent de la même base ouverte. */
function useDaySource() {
  const engine = useEngine();
  const { state } = useContentState();
  if (state.status !== 'ready') throw new Error('Calendrier : la base de contenu n’est pas prête.');
  return { engine, data: state.content.data };
}

/** Un seul jour, tout de suite : aujourd'hui, ou celui qu'on vient de choisir. */
export function useCalendarDay(date: string): CalendarDay {
  const { engine, data } = useDaySource();
  return describeCalendarDay(engine, data, date);
}

/**
 * Mois qui se suivent, calculés l'un après l'autre. Pour repartir d'un autre mois, changer la clé du
 * composant.
 * @param start Premier mois.
 * @param firstCount Nombre de mois à calculer d'emblée.
 */
export function useCalendarMonths(start: string, firstCount: number) {
  const { engine, data } = useDaySource();
  const [months, setMonths] = useState<readonly CalendarMonth[]>([]);
  const [startCount] = useState(firstCount);
  const [wantedCount, setWantedCount] = useState(firstCount);
  const following = addMonths(start, months.length);
  const next = months.length < wantedCount ? following : null;

  useEffect(() => {
    if (next === null) return undefined;
    const signal = { aborted: false };
    void loadCalendarMonth(engine, data, next, signal).then((month) => {
      if (month !== null) setMonths((previous) => [...previous, month]);
    });
    return () => {
      signal.aborted = true;
    };
  }, [engine, data, next]);

  return {
    months,
    /** Les premiers mois sont là. */
    isReady: months.length >= startCount || following === null,
    /** Faux après décembre 4099, dernier mois que le moteur calcule. */
    hasNext: following !== null,
    loadNext: () => setWantedCount(months.length + 1),
  };
}
