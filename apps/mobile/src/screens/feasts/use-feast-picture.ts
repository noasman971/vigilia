import { useDayWords } from '../../companion/use-texts';
import { findFeastGravure } from '../../gravures/choose-gravure';
import type { GravureName } from '../../gravures/gravure-names';

/** Fêtes qui ont leur vignette dans la maquette ; les autres lignes n'ont que des mots. */
const PICTURED = new RegExp(
  [
    '^In Nativitate Domini|Octavæ Nativitatis|infra Octavam Nativ|Vigilia Nativ|^In Epiphania|Stephani Proto',
    'Joannis Apostoli et E|Innocentium|Purificatione|^S\\. Joseph (?:Sponsi|Opif)|Annuntiatione',
    'Resurrectionis|octavam Paschæ|in Albis|^In Ascensione|^Dominica Pentecostes|octavam Pentecostes',
    'Corporis Christi|Cordis Domini|Petri et Pauli|Assumptione|Micha[eë]lis|Omnium Sanctorum|Conceptione Imm',
    'Visitatione|Familiæ|Exaltatione|Pretiosissimi|Passione et Morte|Rosarii',
  ].join('|'),
  'iu',
);

/** Vignette d'une fête dans une liste, d'après son titre latin. */
export function useFeastPicture(title: string): GravureName | null {
  const isPictured = useDayWords() === null || PICTURED.test(title);
  return isPictured ? findFeastGravure(title) : null;
}
