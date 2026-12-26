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
  // Temps de Noël.
  [/^In Nativitate Domini|Octavæ Nativitatis|[Ii]nfra Octavam Nativ|Vigilia Nativ|Nominis Jesu/u, 'f-noel'],
  [/^In Epiphania/u, 'f-epiphanie'],
  [/Baptismatis Domini/u, 'bapteme'],
  [/^S\. Stephani Proto/u, 'etienne'],
  [/^S\. Joannis Apostoli et E/u, 'f-jean'],
  [/Innocentium/u, 'f-innocents'],
  [/Familiæ/u, 'm-recouvrement'],
  // Du Carême à la Trinité.
  [/Adventus$/u, 'avent'],
  [/Cinerum|Quadragesim/u, 'careme'],
  [/in Palmis/u, 'rameaux'],
  [/Cena Domini/u, 'cene'],
  [
    /Passione et Morte|Exaltatione Sanctæ Crucis|Pretiosissimi Sanguinis|Dominica I Passionis/u,
    'm-crucifiement',
  ],
  [/^Sabbato Sancto/u, 'tombeau'],
  [/Resurrectionis|octavam Paschæ|Octava Paschæ|in Albis/u, 'f-paques'],
  [/^In (?:Vigilia Ascensionis|Ascensione)/u, 'f-ascension'],
  [/(?:Vigilia|Dominica|infra octavam|Quattuor Temporum) Pentecostes$/u, 'f-pentecote'],
  [/Trinitatis/u, 'trinite'],
  [/Corporis Christi/u, 'f-dieu'],
  // Fêtes du Seigneur.
  [/Cordis Domini/u, 'f-coeur'],
  [/Transfiguratione/u, 'transfiguration'],
  [/Christi Regis/u, 'christ-roi'],
  // La Vierge et S. Joseph.
  [/Purificatione/u, 'm-presentation'],
  [/^S\. Joseph (?:Sponsi|Opif)/u, 'f-joseph'],
  [/Annuntiatione|Gabri[eë]lis Archangeli/u, 'f-annonciation'],
  [/^In Visitatione/u, 'm-visitation'],
  [/Assumptionis B|^In Assumptione/u, 'f-assomption'],
  [/Conceptione Imm|Virginis Immaculatæ/u, 'f-immaculee'],
  [/Septem Dolorum/u, 'pieta'],
  [/Mariæ Virginis a Rosario|Mariæ Virginis Reginæ/u, 'm-couronnement'],
  [/Beatæ Mariæ Virginis|S(?:anctæ|\.) Mariæ (?:Virg|Sabbato|ad Nives)|Nominis (?:Beatæ )?Mariæ/u, 'vierge'],
  // Anges, saints, défunts.
  [/Micha[eë]lis/u, 'f-michel'],
  [/Angelorum Custodum|Rapha[eë]lis Archangeli/u, 'ange'],
  [/Nativitate S\. Joannis|Vigilia S\. Joannis Bapt|Decollatione S\. Joannis/u, 'jean-baptiste'],
  [/Petri et Pauli|Cathedra S\. Petri|(?:Commemoratione|Conversione) S\. Pauli/u, 'f-pierre'],
  [/^S\. Marci Evang/u, 'ev-mc'],
  [/^S\. Lucæ Evang/u, 'ev-lc'],
  [/^S\. Matthæi Apost/u, 'ev-mt'],
  [/Apostol(?:i|orum)\b/u, 'apotres'],
  [/Omnium Sanctorum/u, 'f-toussaint'],
  [/Defunctorum/u, 'defunts'],
];

/** Gravure d'une fête, ou `null` : ce jour n'a pas la sienne. */
export const findFeastGravure = (title: string): GravureName | null =>
  FEASTS.find(([pattern]) => pattern.test(title))?.[1] ?? null;

/** Livre d'un évangile, d'après sa référence latine (« Joann 21:19-24 », « Luc 2:1-14 »). */
const GOSPELS: readonly (readonly [book: RegExp, gravure: GravureName])[] = [
  [/^\W*(?:Matt|Mt)/iu, 'ev-mt'],
  [/^\W*(?:Marc|Mc)/iu, 'ev-mc'],
  [/^\W*(?:Luc|Lc)/iu, 'ev-lc'],
  // « Joh » : une seule référence de la base, le lundi de la deuxième semaine de Carême.
  [/^\W*(?:Joan|Joh|Io|Jn)/iu, 'ev-jn'],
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
