/**
 * Décisions de la phase 2 dont le point de décision n'est pas encore écrit dans le moteur (plan de la
 * phase 2, lot P08, étape 4). Chaque lot retire les siennes quand il écrit leur point
 * (`applyDecision`) ; la liste doit être vide à la fin du lot P15.
 *
 * Tant qu'une décision y figure, son réglage n'a pas d'effet ; si son `disagreesOn` n'est pas nul, la
 * comparaison la note « non mesurée », sans échec (les confirmations et les entrées à une option,
 * `disagreesOn` nul, n'apparaissent pas au rapport). Si le moteur la consulte quand même, la
 * comparaison échoue (il faut la retirer d'ici). Une fois retirée, ses jours de désaccord sont
 * contrôlés (`disagreesOn`), et le méta-test de fichiers exige son test sans base
 * (`packages/liturgy-engine/test/rubric-decisions/<id>.test.ts`).
 *
 * Les entrées hors de la phase 2 (phases 3 et 5, hors phase, propres locaux) n'y sont pas : elles n'ont
 * pas de point de décision avant leur phase.
 */
import { getRubricDecision, type RubricDecisionId } from './decision-register.ts';

/** Décisions de la phase 2 sans point de décision écrit, par groupe du registre. */
export const DECISION_POINTS_PENDING: readonly RubricDecisionId[] = [
  // Calendrier : lot P10. Le lot P09 a écrit les points des transferts, du temporal et du sanctoral
  // (dont vigilsOmitted pour les tables ; P10 le consulte aussi dans la branche c3).
  'massPrecedenceRanks',
  'holyNameSundayJanuary5Commemoration',
  'saturdayJanuary12Office',
  'saturdayOfOurLadyInChristmastide',
  'christmasOctaveSundayCommemoration',
  'holyFamilyJanuary13Sunday',
  'lordsFeastsList',
  'immaculateOnAdventSunday',
  'ascensionVigilMassRank',
  'saturdayOfficeClass',
  'seasonCommemoration',
  // Commémoraisons : lot P11 (P12 pour le couronnement ; missionSundayCollect écrit au lot P09).
  'rogationsGreaterLitanies',
  'papalCoronationAnniversary',
  'commemorationOrder',
  'commemorationCountLowerClasses',
  'massCommemorationLimitChoice',
  // Messe : lot P12.
  'credoSecondClassFeasts',
  'credoThirdClassMarianFeasts',
  'adventPreface',
  'dataPrefaces',
  'prefaceFromCommemoration',
  'firstClassFeastOnSundayPreface',
  'saturdayOfOurLadyChristmastidePreface',
  'palmSundayLastGospel',
  'pentecostVigilHancIgitur',
  'massNumbersShown',
  // Couleur : lot P14.
  'roseVestments',
  'dayColorSource',
  'sacredHeartColor',
  'dedicationFeasts',
  // Textes : lot P13.
  'nonRubrica1960Condition',
];

const PENDING = new Set<string>(DECISION_POINTS_PENDING);

/**
 * Vrai si le point de décision est écrit : décision de la phase 2, hors de `DECISION_POINTS_PENDING`.
 * Une entrée hors de la phase 2 n'a pas de point de décision avant sa phase.
 * @param id Décision du registre.
 */
export function hasDecisionPoint(id: RubricDecisionId): boolean {
  return getRubricDecision(id).phase === 2 && !PENDING.has(id);
}
