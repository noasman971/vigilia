/**
 * Ce que montre l'écran Aujourd'hui, prêt à afficher. Pur : le moteur et l'instantané du calendrier arrivent
 * en arguments.
 */
import type { CalendarData } from '@vigilia/content-schema';
import { nameCelebration, type CelebrationName } from '../../liturgy/celebration-name.ts';
import { describeColorLines, type ColorLine } from '../../liturgy/color-lines.ts';
import { addDays, describeDay, type DayView, type MassSummary } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { findShownMass } from '../../liturgy/shown-mass.ts';
import { describeMassDetail, type MassDetail } from './mass-detail.ts';
import { findOpeningWords, type OpeningWords } from './opening-words.ts';

/** Messe montrée d'abord : son texte, ou le fait qu'il n'a pas pu être préparé. */
export type ShownMass =
  | { readonly status: 'ready'; readonly words: OpeningWords | null; readonly detail: MassDetail | null }
  | { readonly status: 'failed' };

export type TodayContent = {
  readonly day: DayView;
  readonly colorLines: readonly ColorLine[];
  readonly celebration: CelebrationName;
  readonly shownMass: ShownMass;
  /** Rang de cette messe parmi celles du jour, à partir de 1 ; `null` s'il n'y en a qu'une. */
  readonly shownPlace: number | null;
  /** Lendemain, ou `null` s'il ne se calcule pas. */
  readonly tomorrow: DayView | null;
};

function readShownMass(engine: AppEngine, date: string, summary: MassSummary | null): ShownMass {
  if (summary === null) return { status: 'failed' };
  try {
    const mass = engine.mass(date, summary.massNumber);
    const plan = engine.plan(date).masses.find(({ massNumber }) => massNumber === summary.massNumber);
    const detail = plan === undefined ? null : describeMassDetail(plan, mass);
    return { status: 'ready', words: findOpeningWords(mass), detail };
  } catch {
    // Le jour reste affiché : seule la messe manque, et l'écran le dit.
    return { status: 'failed' };
  }
}

function readTomorrow(engine: AppEngine, data: CalendarData, date: string): DayView | null {
  try {
    return describeDay(engine, data, addDays(date, 1));
  } catch {
    return null;
  }
}

/**
 * Contenu d'Aujourd'hui.
 * @throws si le jour lui-même ne se calcule pas : l'écran montre alors l'erreur.
 */
export function describeToday(engine: AppEngine, data: CalendarData, date: string): TodayContent {
  const day = describeDay(engine, data, date);
  const summary = findShownMass(day);
  return {
    day,
    colorLines: describeColorLines(day),
    celebration: nameCelebration(summary, day.dayOfWeek),
    shownMass: readShownMass(engine, date, summary),
    shownPlace: summary === null || day.masses.length < 2 ? null : day.masses.indexOf(summary) + 1,
    tomorrow: readTomorrow(engine, data, date),
  };
}

/** Contenu d'Aujourd'hui, ou `null` si le jour ne se calcule pas. */
export function readToday(engine: AppEngine, data: CalendarData, date: string): TodayContent | null {
  try {
    return describeToday(engine, data, date);
  } catch (error) {
    console.warn('Jour liturgique non calculé.', error);
    return null;
  }
}

const COUNT_WORDS: Readonly<Record<number, string>> = { 2: 'deux', 3: 'trois' };

/** « trois messes », ou `null` pour une seule. */
export function describeMassCount(day: Pick<DayView, 'masses'>): string | null {
  const count = day.masses.length;
  return count < 2 ? null : `${COUNT_WORDS[count] ?? count} messes`;
}
