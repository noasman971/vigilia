/** Quelle gravure va avec un jour, une heure, un évangile. Pur : tout se lit dans les titres latins de la base. */
import type { OfficeHour } from '@vigilia/liturgy-engine';
import type { GravureName } from './gravure-names.ts';

/** Moment de la journée : « l'image suit l'heure ». */
export type DayMoment = 'matin' | 'midi' | 'soir' | 'nuit';

/** Matin de 5 h à 11 h, midi jusqu'à 17 h, soir jusqu'à 21 h, nuit ensuite. */
export function findDayMoment(hour: number): DayMoment {
  if (hour >= 5 && hour < 11) return 'matin';
  if (hour >= 11 && hour < 17) return 'midi';
  return hour >= 17 && hour < 21 ? 'soir' : 'nuit';
}

/** Fêtes qui ont leur gravure, reconnues à leur titre latin ; la première ligne qui convient l'emporte. */
const FEASTS: readonly (readonly [title: RegExp, gravure: GravureName])[] = [
  [/^In Nativitate Domini|Octavæ Nativitatis|infra Octavam Nativ|Vigilia Nativ/iu, 'f-noel'],
  [/^In Epiphania/u, 'f-epiphanie'],
  [/Stephani Proto/u, 'etienne'],
  [/Joannis Apostoli et E/u, 'f-jean'],
  [/Innocentium/u, 'f-innocents'],
  [/Purificatione/u, 'm-presentation'],
  [/^S\. Joseph (?:Sponsi|Opif)/u, 'f-joseph'],
  [/Annuntiatione/u, 'f-annonciation'],
  [/Resurrectionis|octavam Paschæ|in Albis/u, 'f-paques'],
  [/^In Ascensione/u, 'f-ascension'],
  [/^Dominica Pentecostes|octavam Pentecostes/u, 'f-pentecote'],
  [/Corporis Christi/u, 'f-dieu'],
  [/Cordis Domini/u, 'f-coeur'],
  [/Petri et Pauli/u, 'f-pierre'],
  [/Assumptione/u, 'f-assomption'],
  [/Micha[eë]lis/u, 'f-michel'],
  [/Omnium Sanctorum/u, 'f-toussaint'],
  [/Conceptione Imm/u, 'f-immaculee'],
  [/Visitatione/u, 'm-visitation'],
  [/Familiæ/u, 'm-recouvrement'],
  [/Exaltatione|Pretiosissimi|Passione et Morte/u, 'm-crucifiement'],
  [/Rosarii/u, 'm-couronnement'],
];

/** Gravure d'une fête, ou `null` : ce jour n'a pas la sienne. */
export const findFeastGravure = (title: string): GravureName | null =>
  FEASTS.find(([pattern]) => pattern.test(title))?.[1] ?? null;

/** Livre d'un évangile, d'après sa référence latine (« Joann 21:19-24 », « Luc 2:1-14 »). */
const GOSPELS: readonly (readonly [book: RegExp, gravure: GravureName])[] = [
  [/^\W*(?:Matt|Mt)/iu, 'ev-mt'],
  [/^\W*(?:Marc|Mc)/iu, 'ev-mc'],
  [/^\W*(?:Luc|Lc)/iu, 'ev-lc'],
  [/^\W*(?:Joan|Io|Jn)/iu, 'ev-jn'],
];

/** Gravure d'un évangéliste, ou `null` si la référence n'en nomme aucun. */
export const findGospelGravure = (reference: string): GravureName | null =>
  GOSPELS.find(([pattern]) => pattern.test(reference))?.[1] ?? null;

/** Gravure en tête de chaque heure, et ce qu'il faut en garder. */
export const HOUR_GRAVURES: Readonly<Record<OfficeHour, GravureName>> = {
  matins: 'choeur',
  lauds: 'matin',
  prime: 'matinee',
  terce: 'm-pentecote',
  sext: 'midi',
  none: 'm-crucifiement',
  vespers: 'soir',
  compline: 'nuit',
};
