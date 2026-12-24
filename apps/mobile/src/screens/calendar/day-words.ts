/** Mots d'un jour du calendrier : ligne de la liste, case du mois, détail, lecteur d'écran. Pur. */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { nameCelebrationOf } from '../../liturgy/celebration-name.ts';
import { UNVERIFIED_YEAR_TEXT, type ColorView, type DayView } from '../../liturgy/day-view.ts';
import { PERIOD_WORDS } from '../../liturgy/season-words.ts';
import { CLASS_WORDS, COLOR_NAMES, formatColorName, formatLongDate } from '../../ui/liturgical-words.ts';
import type { CalendarDay } from './calendar-days.ts';

/** Phrase d'un jour que le moteur n'a pas pu calculer. */
export const FAILED_DAY_TEXT = 'Ce jour n’a pas pu être calculé.';

/** Titre d'un jour que la base ne nomme pas. Aucun cas de 2020 à 2050. */
export const MISSING_TITLE_TEXT = 'Titre absent de nos textes.';

const COUNT_WORDS: Readonly<Record<number, string>> = { 2: 'deux', 3: 'trois' };

const isPresent = (text: string | null): text is string => text !== null;

/** Jour qui ressort dans la liste : 1re classe ou dimanche (maquette C). Un choix de mise en page. */
export function isProminentDay(day: Pick<DayView, 'classNumber' | 'dayOfWeek'>): boolean {
  return day.classNumber === 1 || day.dayOfWeek === 0;
}

/** Couleurs d'une messe, chacune une fois, dans l'ordre où elles paraissent. */
const listColors = (view: ColorView): readonly LiturgicalColor[] =>
  view.parts.length === 0 ? [view.color] : [...new Set(view.parts.map((part) => part.color))];

/**
 * Couleur de la messe quand elle n'est pas celle du jour, ou qu'elle change en route : « Messe : rouge »,
 * « Action liturgique : noir puis violet ».
 * @returns `null` si la couleur du jour dit tout.
 */
export function describeMassColors(day: Pick<DayView, 'color' | 'dayOfWeek' | 'masses'>): string | null {
  const colors = [...new Set(day.masses.flatMap(({ color }) => (color === null ? [] : listColors(color))))];
  if (colors.length === 0 || (colors.length === 1 && colors[0] === day.color?.color)) return null;
  const name = nameCelebrationOf(day);
  const subject = name === 'Messe' && day.masses.length > 1 ? 'Messes' : name;
  return `${subject} : ${colors.map((color) => COLOR_NAMES[color]).join(' puis ')}`;
}

/** « trois messes », ou `null` pour une seule. */
export function describeMassCount(day: Pick<DayView, 'masses'>): string | null {
  const count = day.masses.length;
  return count < 2 ? null : `${COUNT_WORDS[count] ?? count} messes`;
}

/** Mémoires que la base ne nomme pas, ou `null` s'il n'y en a pas. */
export function describeUntitledMemories(day: Pick<DayView, 'untitledCommemorationCount'>): string | null {
  const count = day.untitledCommemorationCount;
  if (count === 0) return null;
  return count === 1
    ? 'Une mémoire, sans titre dans nos textes.'
    : `${count} mémoires, sans titre dans nos textes.`;
}

/** « Début de l'Avent », le premier jour d'un temps ; `null` un autre jour. */
export function describePeriodStart(day: Pick<DayView, 'period' | 'isPeriodStart'>): string | null {
  return day.isPeriodStart ? PERIOD_WORDS[day.period].start : null;
}

/** Couleur et classe, « Violet · 2e classe », à l'écran et pour le lecteur d'écran, qui lit mal « 2e ». */
export function describeColorAndClass(day: Pick<DayView, 'classNumber' | 'color'>) {
  const color = day.color === null ? null : formatColorName(day.color.color, day.color.allowedColor);
  const words = day.classNumber === null ? null : CLASS_WORDS[day.classNumber];
  return {
    written: [color, words?.written ?? null].filter(isPresent).join(' · '),
    spoken: [color, words?.spoken ?? null].filter(isPresent).join(', '),
  };
}

/** Tout ce qu'une ligne ou une case dit au lecteur d'écran, d'une seule traite. */
export function describeDayForReader({ date, view }: CalendarDay, today: string): string {
  const day = [date === today ? 'Aujourd’hui' : null, formatLongDate(date, false)];
  if (view === null) return [...day, FAILED_DAY_TEXT].filter(isPresent).join(', ');
  const memories = view.commemorationTitles.map((title) => `Mémoire : ${title}`);
  return [
    ...day,
    describePeriodStart(view),
    view.title === '' ? MISSING_TITLE_TEXT : view.title,
    describeColorAndClass(view).spoken,
    describeMassCount(view),
    describeMassColors(view),
    ...memories,
    describeUntitledMemories(view),
    view.isVerifiedYear ? null : UNVERIFIED_YEAR_TEXT,
  ]
    .filter(isPresent)
    .join(', ');
}
