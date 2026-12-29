import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { useEffect, useState } from 'react';
import { computeRange } from '../../liturgy/compute-range';
import { readOfficeTitle } from '../../liturgy/day-view';
import type { AppEngine } from '../../liturgy/engine';
import { useEngine } from '../../liturgy/engine-context';

/** Un jour de la carte : de quoi le peindre et le nommer. */
export type CardDay = { readonly title: string; readonly color: LiturgicalColor | null };

function readCardDay(engine: AppEngine, date: string): CardDay | null {
  try {
    const day = engine.day(date);
    return { title: readOfficeTitle(day), color: day.color?.color ?? null };
  } catch (error) {
    console.warn('Jour non calculé.', error);
    return null;
  }
}

/** Jours calculés par petites tranches, sans bloquer l'écran ; un jour absent de la carte n'est pas encore prêt. */
export function useCardDays(dates: readonly string[]): ReadonlyMap<string, CardDay> {
  const engine = useEngine();
  const [days, setDays] = useState<ReadonlyMap<string, CardDay>>(new Map());
  const wanted = dates.join(' ');
  useEffect(() => {
    const signal = { aborted: false };
    const found = new Map<string, CardDay>();
    const onDay = (date: string) => {
      const day = readCardDay(engine, date);
      if (day !== null) found.set(date, day);
    };
    void computeRange(wanted.split(' '), { signal, onDay }).then(() => {
      if (!signal.aborted) setDays((previous) => new Map([...previous, ...found]));
    });
    return () => {
      signal.aborted = true;
    };
  }, [engine, wanted]);
  return days;
}
