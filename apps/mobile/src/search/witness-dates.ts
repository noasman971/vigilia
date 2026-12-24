/** Jours dont la messe sert à chercher dans l'ordinaire. Pur. */
import {
  computeDayOfWeek,
  computeEasterDate,
  formatCivilDate,
  parseCivilDate,
} from '@vigilia/liturgy-engine';
import { addDays } from '../liturgy/day-view.ts';

const DAYS_IN_WEEK = 7;
/**
 * Jours où chercher un Gloria. La plus longue suite de dimanches sans lui va de la Septuagésime à Pâques, neuf
 * semaines plus tard ; la semaine d'avant s'y ajoute.
 */
const GLORIA_DAYS = 70;

const readDayOfWeek = (date: string) => computeDayOfWeek(parseCivilDate(date));

const findNextSunday = (today: string) => addDays(today, DAYS_IN_WEEK - readDayOfWeek(today));

/** Défunts d'une année : le 2 novembre, ou le lundi 3 si le 2 est un dimanche (CR n. 16b). */
function findAllSoulsDay(year: number): string {
  const date = `${year}-11-02`;
  return readDayOfWeek(date) === 0 ? addDays(date, 1) : date;
}

const findEaster = (year: number) => formatCivilDate(computeEasterDate(year));
const findHolyThursday = (year: number) => addDays(findEaster(year), -3);

/** Premier jour après `date` d'une fête qui revient chaque année. */
function findNext(date: string, findInYear: (year: number) => string): string {
  const { year } = parseCivilDate(date);
  const found = findInYear(year);
  return found > date ? found : findInYear(year + 1);
}

/** Jours qui, avec aujourd'hui et un jour de Gloria, disent tout l'ordinaire. */
export type WitnessDates = {
  /** Le Credo, qu'une férie n'a pas. Il répond aussi les Vendredi et Samedi saints, qui n'ont pas d'ordinaire. */
  readonly nextSunday: string;
  /** Leurs propres formes (« dona eis réquiem »). */
  readonly allSouls: string;
  /** « Ite, Missa est, allelúja, allelúja » ; et le psaume 42, omis au temps de la Passion. */
  readonly easter: string;
  /** L'encensement, « Benedicámus Dómino ». Aujourd'hui compte : ce jour a deux messes, qui diffèrent. */
  readonly holyThursday: string;
};

/** @param today « 2026-12-23 ». */
export const findWitnessDates = (today: string): WitnessDates => ({
  nextSunday: findNextSunday(today),
  allSouls: findNext(today, findAllSoulsDay),
  easter: findNext(today, findEaster),
  holyThursday: findNext(addDays(today, -1), findHolyThursday),
});

/**
 * Jours où prendre le Gloria, le premier qui l'a : le prochain dimanche ; ou bien, en Avent et de la
 * Septuagésime à Pâques, le jour le plus proche.
 */
export const listGloriaDates = (today: string): readonly string[] => [
  findNextSunday(today),
  ...Array.from({ length: GLORIA_DAYS }, (_, index) => addDays(today, index + 1)),
];
