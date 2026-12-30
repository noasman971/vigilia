import { useMemo } from 'react';
import { readDayMeditations } from '../../companion/day-meditations';
import { readPrintedFrench } from '../../companion/mass-words';
import { useLibrary } from '../../library/library-context';
import { useEngineIfReady } from '../../liturgy/engine-context';
import { findShownMass } from '../../liturgy/shown-mass';
import { readCollect, type Collect } from './collect';
import { listWeek, readLectioOfDay, type LectioOfDay } from './lectio-of-day';

/** Méditations de l'app ; vide : la lectio du jour n'y est pas, et seul le plan de 260 jours se montre. */
export function useDayMeditations() {
  const library = useLibrary();
  return useMemo(() => readDayMeditations(library), [library]);
}

/** Lectio de quelques dates ; `null` sans méditations, ou tant que la messe ne se calcule pas. */
function useLectioOf(dates: readonly string[]): readonly LectioOfDay[] | null {
  const meditations = useDayMeditations();
  const engine = useEngineIfReady();
  return useMemo(
    () =>
      engine === null || meditations.length === 0
        ? null
        : dates.map((date) => readLectioOfDay(engine, meditations, date)),
    [engine, meditations, dates],
  );
}

/** Lectio d'une date ; `null` : cette app n'a que le plan. */
export function useLectioOfDay(date: string): LectioOfDay | null {
  const dates = useMemo(() => [date], [date]);
  return useLectioOf(dates)?.[0] ?? null;
}

/** Lectio des sept jours de la semaine d'une date, du lundi au dimanche. */
export function useLectioWeek(date: string): readonly LectioOfDay[] {
  const dates = useMemo(() => listWeek(date), [date]);
  return useLectioOf(dates) ?? [];
}

/** Oraison de la messe d'une date ; `null` : elle n'en a pas à part, ou ne se calcule pas. */
export function useCollect(date: string): Collect | null {
  const library = useLibrary();
  const engine = useEngineIfReady();
  return useMemo(() => {
    if (engine === null) return null;
    try {
      const mass = findShownMass(engine.plan(date));
      if (mass === null) return null;
      return readCollect(engine.mass(date, mass.massNumber), readPrintedFrench(library));
    } catch (error) {
      console.warn('Oraison du jour non calculée.', error);
      return null;
    }
  }, [engine, library, date]);
}
