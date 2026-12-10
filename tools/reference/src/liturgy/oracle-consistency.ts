/**
 * Contrôle de l'oracle lui-même (ADR 0008, section 8.4, `oracleConsistency`) : la clé des
 * commémoraisons de Laudes égale celle de la messe 1, un nombre connu de jours sur 2020-2050. Un autre
 * nombre signale un oracle ou une normalisation qui a changé, avant toute comparaison avec Vigilia.
 *
 * Mesure du lot P02 (10 décembre 2026) : 11 273 jours sur 11 323. Les 50 autres : 26 Propagation
 * (messe seulement), 23 grandes litanies (messe seulement), 2049-03-09 (gagnants différents). L'ADR
 * notait 11 272, mesuré par un prototype qui ne normalisait pas `Tempora/PentEpi4-0` en
 * `Tempora/Epi4-0` (2043-11-01) ; la règle de la section 8.4 le fait.
 */
import { areComparableValuesEqual } from './compare-days.ts';
import type { ComparableMass, ComparableOffice } from './comparable-day.ts';

/**
 * Vrai si les commémoraisons de Laudes égalent celles de la messe 1, dans l'ordre.
 * @param office Office comparable.
 * @param firstMass Messe 1 comparable, ou `undefined` si la date n'a pas de messe.
 */
export function isLaudesEqualToFirstMass(
  office: ComparableOffice,
  firstMass: ComparableMass | undefined,
): boolean {
  return (
    firstMass !== undefined && areComparableValuesEqual(office.laudesCommemorations, firstMass.commemorations)
  );
}
