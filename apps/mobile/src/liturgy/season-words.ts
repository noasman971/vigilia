/**
 * Noms français des temps liturgiques, et premier jour de chacun. Pur. Le moteur dit le temps (CR n. 71-77) ;
 * les mots sont ici, comme ceux des couleurs. « Temps après l'Épiphanie » et « après la Pentecôte » : le Code
 * dit « per annum » pour les deux, le missel les distingue.
 */
import {
  computeDayOfYear,
  computeLiturgicalSeason,
  convertDayOfYearToDate,
  type CivilDate,
  type LiturgicalPeriodId,
} from '@vigilia/liturgy-engine';

/** Nom, puis la même chose après « Début » : « Avent », « Début de l'Avent ». */
type PeriodWords = { readonly name: string; readonly start: string };

export const PERIOD_WORDS: Readonly<Record<LiturgicalPeriodId, PeriodWords>> = {
  advent: { name: 'Avent', start: 'Début de l’Avent' },
  christmas: { name: 'Temps de Noël', start: 'Début du temps de Noël' },
  epiphany: { name: 'Temps de l’Épiphanie', start: 'Début du temps de l’Épiphanie' },
  'after-epiphany': { name: 'Temps après l’Épiphanie', start: 'Début du temps après l’Épiphanie' },
  septuagesima: { name: 'Temps de la Septuagésime', start: 'Début du temps de la Septuagésime' },
  lent: { name: 'Carême', start: 'Début du Carême' },
  passion: { name: 'Temps de la Passion', start: 'Début du temps de la Passion' },
  'holy-week': { name: 'Semaine sainte', start: 'Début de la Semaine sainte' },
  easter: { name: 'Temps pascal', start: 'Début du temps pascal' },
  ascension: { name: 'Temps de l’Ascension', start: 'Début du temps de l’Ascension' },
  'pentecost-octave': { name: 'Octave de la Pentecôte', start: 'Début de l’octave de la Pentecôte' },
  'after-pentecost': { name: 'Temps après la Pentecôte', start: 'Début du temps après la Pentecôte' },
};

/** Vrai le premier jour d'un temps. Le 1er janvier n'en est jamais un : Noël a commencé le 25 décembre. */
export function isFirstDayOfPeriod(date: CivilDate): boolean {
  const dayOfYear = computeDayOfYear(date);
  if (dayOfYear === 1) return false;
  const eve = convertDayOfYearToDate(date.year, dayOfYear - 1);
  return computeLiturgicalSeason(eve).period !== computeLiturgicalSeason(date).period;
}
