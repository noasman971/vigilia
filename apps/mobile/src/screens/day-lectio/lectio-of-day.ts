/** La lectio d'un jour : son évangile, dit par le moteur, et sa méditation. Pur : le moteur arrive en argument. */
import type { DayMeditation } from '@vigilia/content-schema';
import { chooseMeditation } from '../../companion/day-meditations.ts';
import type { BookId } from '../../library/library-types.ts';
import { addDays } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { readGospel, readGospelReference } from '../../liturgy/gospel.ts';
import { describeGospelPlace, nameGospelBook } from '../../liturgy/gospel-name.ts';
import { findShownMass } from '../../liturgy/shown-mass.ts';
import { readVerseRanges } from '../gospel/bible-gospel.ts';

export type LectioOfDay = {
  readonly date: string;
  /** « Saint Luc 2, 15-20 » ; `null` : un jour sans évangile à part (Vendredi et Samedi saints), ou qui ne se calcule pas. */
  readonly reference: string | null;
  /** `null` : elle n'est pas encore écrite. */
  readonly meditation: DayMeditation | null;
};

type Gospel = DayMeditation['gospel'];

const GOSPELS: readonly BookId[] = ['mt', 'mc', 'lc', 'jn'];
const isGospelBook = (book: BookId): book is Gospel['book'] => GOSPELS.includes(book);

/** « Saint Luc 2, 15-20 » ; « Saint Jean 15, 26-27; 16, 1-4 ». */
export function nameGospel({ book, ranges }: Gospel): string {
  const verses = ranges.map(
    ({ chapter, first, last }) => `${chapter}, ${first}${last > first ? `-${last}` : ''}`,
  );
  return `${nameGospelBook(book)} ${verses.join('; ')}`;
}

/** Évangile de la messe montrée d'abord, et son formulaire ; `null` : aucune messe. */
function readMassGospel(engine: AppEngine, date: string) {
  const mass = findShownMass(engine.plan(date));
  if (mass === null) return null;
  const blocks = mass.isFullText ? null : readGospel(engine.mass(date, mass.massNumber));
  const place = blocks === null ? null : describeGospelPlace(readGospelReference(blocks));
  const ranges = place === null ? null : readVerseRanges(place.reference);
  const gospel: Gospel | null =
    place === null || ranges === null || !isGospelBook(place.book) ? null : { book: place.book, ranges };
  return { day: mass.file ?? '', reference: place?.reference ?? null, gospel };
}

/** La lectio d'une date. Un jour qui ne se calcule pas n'a ni évangile ni méditation : l'écran le dit. */
export function readLectioOfDay(
  engine: AppEngine,
  meditations: readonly DayMeditation[],
  date: string,
): LectioOfDay {
  try {
    const found = readMassGospel(engine, date);
    const meditation = found === null ? null : chooseMeditation(meditations, { ...found, date });
    const reference = meditation === null ? (found?.reference ?? null) : nameGospel(meditation.gospel);
    return { date, reference, meditation };
  } catch (error) {
    // Sans la date : le journal du téléphone n'a pas à dire quel jour on prie.
    console.warn('Lectio du jour non calculée.', error);
    return { date, reference: null, meditation: null };
  }
}

const WEEK = 7;
const MONDAY = 1;

/** Les sept jours, du lundi au dimanche, de la semaine d'une date. */
export function listWeek(date: string): readonly string[] {
  const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay();
  const monday = addDays(date, -((dayOfWeek + WEEK - MONDAY) % WEEK));
  return Array.from({ length: WEEK }, (_, index) => addDays(monday, index));
}
