/** Lecture de la base publique, à la construction du site seulement. */
import { resolve } from 'node:path';
import { ContentDatabaseError, readCalendarData, type CalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import type { CalendarDay } from '../calendar/calendar-day.ts';
import { computeCalendar, listSiteDates } from './compute-calendar.ts';

/** Base publique, depuis le dossier du site (`scripts/astro.js` s'y place). */
const DATABASE_PATH = '../../content/build/public.sqlite';

/**
 * Lit l'instantané du calendrier.
 * @throws {Error} avec la commande à lancer, si la base manque ou ne convient pas.
 */
export function readSiteData(path: string): CalendarData {
  try {
    const database = openContentDatabase(path);
    try {
      return readCalendarData(database.rows);
    } finally {
      database.close();
    }
  } catch (cause) {
    if (!(cause instanceof ContentDatabaseError)) throw cause;
    const advice =
      cause.code === 'busy'
        ? ''
        : ' Le site lit la base publique : lance « npm run contenu » à la racine du dépôt, puis recommence.';
    throw new Error(cause.message + advice, { cause });
  }
}

/**
 * Jours du site, calculés à la construction.
 * @param clock Horloge de la construction : elle ne fixe que les bornes, jamais « aujourd'hui ».
 */
export function readSiteCalendar(clock = new Date()): CalendarDay[] {
  const dates = listSiteDates(clock.getFullYear(), clock.getMonth() + 1);
  return computeCalendar(dates, readSiteData(resolve(DATABASE_PATH)));
}
