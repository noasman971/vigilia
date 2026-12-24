/** Contenu du site, lu à la construction seulement : base publique, puis fichiers de contenu. */
import { resolve } from 'node:path';
import {
  ContentDatabaseError,
  createTextLookup,
  readCalendarData,
  type CalendarData,
  type TextLookup,
} from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { formatCivilDate, type CivilDate } from '@vigilia/liturgy-engine';
import { getMonthKey } from '../content/calendar-day.ts';
import type { PageName, SiteContent, SiteMass, SiteTexts } from '../content/site-content.ts';
import { MISSAL_FILE } from '../views/missal.ts';
import { computeCalendar, listSiteDates } from './compute-calendar.ts';
import { computeMasses } from './compute-masses.ts';
import { findServedFiles, readMassTexts, readSiteTexts } from './content-files.ts';

/** Base publique, depuis le dossier du site (`scripts/astro.js` s'y place). */
const DATABASE_PATH = '../../content/build/public.sqlite';

/**
 * Ouvre la base et la donne à `read`, puis la ferme.
 * @throws {Error} avec la commande à lancer, si la base manque ou ne convient pas.
 */
export function readDatabase<T>(path: string, read: (data: CalendarData, texts: TextLookup) => T): T {
  try {
    const database = openContentDatabase(path);
    try {
      return read(readCalendarData(database.rows), createTextLookup(database.rows));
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

/** Pages qui ont de quoi être montrées. */
export function listPages(texts: SiteTexts, files: readonly string[]): PageName[] {
  const pages: PageName[] = ['accueil', 'messe'];
  if (files.includes(MISSAL_FILE)) pages.push('missel');
  pages.push('calendrier');
  if (Object.keys(texts.prayers.textes).length > 0) pages.push('prieres');
  return [...pages, 'application', 'dons', 'confidentialite', 'credits', 'mentions-legales'];
}

/** Contenu commun à toutes les pages, et messes par mois (`AAAA-MM`). */
export type Site = {
  readonly content: SiteContent;
  readonly masses: ReadonlyMap<string, readonly SiteMass[]>;
};

/** Lus une seule fois : chaque page s'en sert. */
let site: Site | undefined;

function groupMasses(
  dates: readonly CivilDate[],
  data: CalendarData,
  texts: TextLookup,
): Map<string, SiteMass[]> {
  const translations = readMassTexts();
  const months = new Map<string, SiteMass[]>();
  for (const date of dates) {
    const month = getMonthKey(formatCivilDate(date));
    months.set(month, [...(months.get(month) ?? []), ...computeMasses(date, data, texts, translations)]);
  }
  return months;
}

function readSite(base: string): Site {
  // L'horloge ne fixe que les bornes du calendrier, jamais « aujourd'hui ».
  const clock = new Date();
  const dates = listSiteDates(clock.getFullYear(), clock.getMonth() + 1);
  return readDatabase(resolve(DATABASE_PATH), (data, texts) => {
    const siteTexts = readSiteTexts();
    const files = [...findServedFiles().keys()];
    const content: SiteContent = {
      base: `${base.replace(/\/$/, '')}/`,
      pages: listPages(siteTexts, files),
      days: computeCalendar(dates, data),
      files,
      ...siteTexts,
    };
    return { content, masses: groupMasses(dates, data, texts) };
  });
}

/**
 * Contenu et messes du site.
 * @param base `import.meta.env.BASE_URL` : le site peut être servi dans un sous-dossier.
 */
export const readSiteOnce = (base: string): Site => (site ??= readSite(base));
