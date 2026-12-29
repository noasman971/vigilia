/**
 * Ce que montre l'accueil, prêt à afficher. Pur : le moteur et l'instantané du calendrier arrivent en arguments.
 */
import type { CalendarData } from '@vigilia/content-schema';
import { nameCelebration, type CelebrationName } from '../../liturgy/celebration-name.ts';
import { addDays, describeDay, type DayView } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { readGospel, readGospelReference } from '../../liturgy/gospel.ts';
import { findShownMass } from '../../liturgy/shown-mass.ts';

export type TodayContent = {
  readonly day: DayView;
  readonly celebration: CelebrationName;
  /** Référence latine de l'évangile, ou `null` : il se lit dans le texte continu du jour. */
  readonly gospelReference: string | null;
  /** Lendemain, ou `null` s'il ne se calcule pas. */
  readonly tomorrow: DayView | null;
};

/** Un calcul qui échoue n'emporte pas la page : ce qu'il donnait manque seulement. */
function tryRead<T>(read: () => T): T | null {
  try {
    return read();
  } catch (error) {
    // Sans la date : le journal du téléphone n'a pas à dire quel jour on prie.
    console.warn('Partie de l’accueil non calculée.', error);
    return null;
  }
}

function readReference(engine: AppEngine, { date, ...day }: DayView): string | null {
  const mass = findShownMass(day);
  if (mass === null || mass.isFullText) return null;
  const gospel = readGospel(engine.mass(date, mass.massNumber));
  return gospel === null ? null : readGospelReference(gospel);
}

/**
 * Contenu de l'accueil.
 * @throws si le jour lui-même ne se calcule pas.
 */
export function describeToday(engine: AppEngine, data: CalendarData, date: string): TodayContent {
  const day = describeDay(engine, data, date);
  return {
    day,
    celebration: nameCelebration(findShownMass(day), day.dayOfWeek),
    gospelReference: tryRead(() => readReference(engine, day)),
    tomorrow: tryRead(() => describeDay(engine, data, addDays(date, 1))),
  };
}

/** Contenu de l'accueil, ou `null` si le jour ne se calcule pas. */
export const readToday = (engine: AppEngine, data: CalendarData, date: string): TodayContent | null =>
  tryRead(() => describeToday(engine, data, date));
