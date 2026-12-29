/** Mots des filtres et du panneau de la carte des églises. Pur. */
import { countFilters, wantsHour, type ChurchFilter } from '../../churches/church-filter.ts';
import { addDays, readWeekday } from '../../churches/church-times.ts';
import { capitalize, WEEKDAY_NAMES } from '../../ui/liturgical-words.ts';
import { countWords } from '../confession/fault-words.ts';

/** Espace fine insécable entre les milliers. */
const groupThousands = (words: string): string => words.replaceAll(/\B(?=(\d{3})+\b)/gu, '\u202f');

/** « 37 églises ». */
export const writeShownCount = (count: number): string =>
  count === 0 ? 'Aucune église' : groupThousands(countWords(count, 'église'));

/** Bouton qui referme les filtres. */
export const writeSeeButton = (count: number): string =>
  count === 0 ? 'Revenir à la carte' : `Voir ${writeShownCount(count)}`;

type Shown = {
  /** Églises de la vue dont une heure est connue. */
  readonly timed: number;
  readonly count: number;
  /** Vrai : de si loin, elles se comptent sans s'ouvrir. */
  readonly isFar: boolean;
  readonly filter: ChurchFilter;
};

const NEAREST_FIRST = 'La plus proche d’abord.';

function describeTimed(timed: number, count: number): string {
  if (timed === 0) return 'Aucune heure connue.';
  if (timed < count) return `${timed} avec une heure connue.`;
  return count === 1 ? 'Avec une heure connue.' : 'Toutes avec une heure connue.';
}

/** Sous le nombre d'églises : combien ont une heure, et l'ordre de la liste. Vide : rien à en dire. */
export function describeShown({ timed, count, isFar, filter }: Shown): string {
  if (isFar) {
    const open = 'Touchez un rond ou agrandissez la carte pour voir les églises.';
    const isIgnored = filter.day !== null || filter.isNow;
    return isIgnored ? `${open} De si loin, elles sont toutes comptées, sans tenir compte du jour.` : open;
  }
  const hours = wantsHour(filter) ? [] : [describeTimed(timed, count)];
  return [...hours, ...(count > 1 ? [NEAREST_FIRST] : [])].join(' ');
}

export const describeEmptiness = (filter: ChurchFilter): string =>
  countFilters(filter) === 0
    ? 'Aucune église connue dans cette partie de la carte.'
    : 'Aucune église ne répond à vos filtres dans cette partie de la carte.';

/** Pastille du jour : « Jour », « Demain », « Dimanche 27 ». */
export function nameDay(day: number | null, today: string): string {
  if (day === null) return 'Jour';
  if (day < 2) return day === 0 ? 'Aujourd’hui' : 'Demain';
  const date = addDays(today, day);
  const quantieme = Number(date.slice(8));
  return `${capitalize(WEEKDAY_NAMES[readWeekday(date)] ?? '')} ${quantieme === 1 ? '1er' : quantieme}`;
}
