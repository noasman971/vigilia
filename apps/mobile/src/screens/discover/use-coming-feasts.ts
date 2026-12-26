import { useEffect, useState } from 'react';
import { computeRange } from '../../liturgy/compute-range';
import { useEngine } from '../../liturgy/engine-context';
import { listDaysAhead, readGreatFeast, type ComingFeast } from './coming-feasts';

/** Prochaines grandes fêtes, `count` au plus ; vide tant qu'elles se calculent, sans bloquer l'écran. */
export function useComingFeasts(today: string, count: number): readonly ComingFeast[] {
  const engine = useEngine();
  const [feasts, setFeasts] = useState<readonly ComingFeast[]>([]);
  useEffect(() => {
    let isLeft = false;
    const found: ComingFeast[] = [];
    const signal = { aborted: false };
    const onDay = (date: string) => {
      const feast = readGreatFeast(engine, date);
      if (feast !== null) found.push(feast);
      if (found.length === count) signal.aborted = true;
    };
    void computeRange(listDaysAhead(today), { signal, onDay }).then(() => {
      if (!isLeft) setFeasts(found);
    });
    return () => {
      isLeft = true;
      signal.aborted = true;
    };
  }, [engine, today, count]);
  return feasts;
}
