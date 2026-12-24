/**
 * Temps liturgique d'un jour (CR n. 71-77, à vérifier ; `docs/calendrier.md`, « Temps liturgiques :
 * bornes »). Code écrit pour Vigilia : DO ne nomme que des semaines (`computeLiturgicalWeek`).
 *
 * Le jour est celui de l'office, à Laudes. Une borne placée aux Vêpres ou à None tombe donc le lendemain.
 * Deux jours changent de temps à la messe : le Samedi saint (la messe de la vigile pascale ouvre le temps
 * pascal, n. 76) et la vigile de la Pentecôte (sa messe ouvre l'octave, n. 76c). Ils gardent ici le temps
 * de leurs Laudes.
 */
import { assertSupportedCivilDate, computeDayOfYear, type CivilDate } from './civil-date.ts';
import { computeEasterDate, computeFirstAdventSunday } from './computus.ts';

/** Temps de l'année liturgique (CR n. 71 à 77). */
export type LiturgicalSeasonId = 'advent' | 'christmas' | 'septuagesima' | 'lent' | 'paschal' | 'per-annum';

/**
 * Partie d'un temps, et le temps qui la contient. `holy-week` est la seconde semaine du temps de la Passion
 * (n. 74b et 75) ; `after-epiphany` et `after-pentecost` sont les deux périodes du temps « per annum ».
 */
const SEASON_OF_PERIOD = {
  advent: 'advent',
  christmas: 'christmas',
  epiphany: 'christmas',
  'after-epiphany': 'per-annum',
  septuagesima: 'septuagesima',
  lent: 'lent',
  passion: 'lent',
  'holy-week': 'lent',
  easter: 'paschal',
  ascension: 'paschal',
  'pentecost-octave': 'paschal',
  'after-pentecost': 'per-annum',
} as const satisfies Readonly<Record<string, LiturgicalSeasonId>>;

/** Partie d'un temps liturgique. */
export type LiturgicalPeriodId = keyof typeof SEASON_OF_PERIOD;

/** Temps d'un jour, et la partie de ce temps. */
export type LiturgicalSeason = {
  readonly season: LiturgicalSeasonId;
  readonly period: LiturgicalPeriodId;
};

/** Premier jour de chaque partie, en jours comptés depuis Pâques. */
const DAYS_FROM_EASTER = {
  septuagesima: -63,
  ashWednesday: -46,
  passionSunday: -14,
  palmSunday: -7,
  ascension: 39,
  pentecost: 49,
  trinitySunday: 56,
} as const;

/** De Noël au 13 janvier (n. 72) ; `null` un autre jour. */
function findChristmasPeriod({ month, day }: CivilDate): LiturgicalPeriodId | null {
  if (month === 12 && day >= 25) return 'christmas';
  if (month !== 1 || day > 13) return null;
  return day < 6 ? 'christmas' : 'epiphany';
}

/** Du 14 janvier à la veille de l'Avent (n. 73 à 77), selon le nombre de jours depuis Pâques. */
function findPeriodAroundEaster(daysFromEaster: number): LiturgicalPeriodId {
  if (daysFromEaster < DAYS_FROM_EASTER.septuagesima) return 'after-epiphany';
  if (daysFromEaster < DAYS_FROM_EASTER.ashWednesday) return 'septuagesima';
  if (daysFromEaster < DAYS_FROM_EASTER.passionSunday) return 'lent';
  if (daysFromEaster < DAYS_FROM_EASTER.palmSunday) return 'passion';
  if (daysFromEaster < 0) return 'holy-week';
  if (daysFromEaster < DAYS_FROM_EASTER.ascension) return 'easter';
  if (daysFromEaster < DAYS_FROM_EASTER.pentecost) return 'ascension';
  if (daysFromEaster < DAYS_FROM_EASTER.trinitySunday) return 'pentecost-octave';
  return 'after-pentecost';
}

function findPeriod(date: CivilDate): LiturgicalPeriodId {
  const christmasPeriod = findChristmasPeriod(date);
  if (christmasPeriod !== null) return christmasPeriod;
  const dayOfYear = computeDayOfYear(date);
  if (dayOfYear >= computeDayOfYear(computeFirstAdventSunday(date.year))) return 'advent';
  return findPeriodAroundEaster(dayOfYear - computeDayOfYear(computeEasterDate(date.year)));
}

/**
 * Temps liturgique d'un jour, à Laudes.
 * @param date Date acceptée (1583 à 4099).
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeLiturgicalSeason(date: CivilDate): LiturgicalSeason {
  assertSupportedCivilDate(date);
  const period = findPeriod(date);
  return { season: SEASON_OF_PERIOD[period], period };
}

const SEASON_LABELS: Readonly<Record<LiturgicalSeasonId, string>> = {
  advent: 'Avent',
  christmas: 'temps de Noël',
  septuagesima: 'temps de la Septuagésime',
  lent: 'Carême',
  paschal: 'temps pascal',
  'per-annum': 'temps « per annum »',
};

/** Précision à donner après le temps, ou `null` si le temps dit tout. */
const PERIOD_LABELS: Readonly<Record<LiturgicalPeriodId, string | null>> = {
  advent: null,
  christmas: null,
  epiphany: 'temps de l’Épiphanie',
  'after-epiphany': 'après l’Épiphanie',
  septuagesima: null,
  lent: null,
  passion: 'temps de la Passion',
  'holy-week': 'Semaine sainte',
  easter: null,
  ascension: 'temps de l’Ascension',
  'pentecost-octave': 'octave de la Pentecôte',
  'after-pentecost': 'après la Pentecôte',
};

/**
 * Temps en français, avec la partie quand elle précise quelque chose : « Avent », « Carême (Semaine
 * sainte) ».
 * @param season Temps d'un jour.
 */
export function describeLiturgicalSeason({ season, period }: LiturgicalSeason): string {
  const detail = PERIOD_LABELS[period];
  return detail === null ? SEASON_LABELS[season] : `${SEASON_LABELS[season]} (${detail})`;
}
