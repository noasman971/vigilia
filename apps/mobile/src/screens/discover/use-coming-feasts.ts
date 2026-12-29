import { useEffect, useState } from 'react';
import { computeRange } from '../../liturgy/compute-range';
import { useEngine } from '../../liturgy/engine-context';
import type { GreatFeast } from '../../liturgy/great-feasts';
import { findGreatFeast, listDaysAhead } from './coming-feasts';

/** Prochaines grandes fêtes, `count` au plus ; vide tant qu'elles se calculent, sans bloquer l'écran. */
export function useComingFeasts(today: string, count: number): readonly GreatFeast[] {
  const engine = useEngine();
  const [feasts, setFeasts] = useState<readonly GreatFeast[]>([]);
  useEffect(() => {
    let isLeft = false;
    const found: GreatFeast[] = [];
    const signal = { aborted: false };
    const onDay = (date: string) => {
      const feast = findGreatFeast(engine, date);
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
