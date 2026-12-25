/** Fêtes d'une neuvaine : celles que le moteur calcule, transfert compris. Aucune liste écrite à la main. Pur. */
import type { CalendarData } from '@vigilia/content-schema';
import type { NovenaFeast } from '../../devotions/novena.ts';
import { describeDay, type DayView } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import type { CalendarDay } from '../calendar/calendar-days.ts';

/** Féries, jours dans une octave, vigiles. « Die Octavæ » : le jour octave de Noël reste une fête. */
const OTHER_DAY_PATTERN = /^(?:Feria|Sabbato|Die (?!Octav)|In Vigilia)/u;
const SUNDAY_PATTERN = /^Dominica/u;

/**
 * Jour proposé dans « Nouvelle neuvaine » : une fête de 1re ou de 2e classe, sans les dimanches de 2e classe. Un choix
 * de liste, pas une règle : tout autre jour à venir se choisit dans le calendrier.
 */
export const isProposedFeast = (day: Pick<DayView, 'isFeast' | 'classNumber' | 'title'>): boolean =>
  day.isFeast &&
  !OTHER_DAY_PATTERN.test(day.title) &&
  (day.classNumber === 1 || !SUNDAY_PATTERN.test(day.title));

/** Fêtes à venir parmi des jours calculés. Aujourd'hui n'en est pas : sa neuvaine est finie. */
export const listComingFeasts = (days: readonly CalendarDay[], today: string): readonly DayView[] =>
  days.flatMap(({ date, view }) => (view !== null && date > today && isProposedFeast(view) ? [view] : []));

/** Fichier de l'office d'un jour, ou `null` s'il n'en a pas. */
const readOfficeFile = (engine: Pick<AppEngine, 'day'>, date: string): string | null =>
  engine.day(date).office.occurrence.winning.file;

/** Fête d'une neuvaine, pour un jour choisi ; `null` si ce jour ne se calcule pas, ou n'est pas à venir. */
export function findNovenaFeast(
  engine: Pick<AppEngine, 'day'>,
  date: string,
  today: string,
): NovenaFeast | null {
  try {
    const file = readOfficeFile(engine, date);
    return file === null || date <= today ? null : { file, date };
  } catch {
    // Adresse écrite à la main, ou jour hors des années calculées.
    return null;
  }
}

/**
 * Titre latin d'une fête gardée ; `null` si ce jour ne se calcule plus, ou s'il est à une autre fête (base mise à jour).
 */
export function readFeastTitle(
  engine: Pick<AppEngine, 'day' | 'plan'>,
  data: CalendarData,
  { file, date }: NovenaFeast,
): string | null {
  try {
    const title = readOfficeFile(engine, date) === file ? describeDay(engine, data, date).title : '';
    return title === '' ? null : title;
  } catch (error) {
    console.warn('Jour non calculé.', error);
    return null;
  }
}
