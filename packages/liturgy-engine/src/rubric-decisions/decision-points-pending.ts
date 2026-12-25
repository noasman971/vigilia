/**
 * Décisions de la phase 2 dont le point de décision n'est pas encore écrit dans le moteur (plan de la
 * phase 2, lot P08, étape 4). Chaque lot retire les siennes quand il écrit leur point
 * (`applyDecision`) ; la liste doit être vide à la fin du lot P15 (vide depuis la fusion des pistes
 * P13 et P14 ; le méta-test de fichiers l'exige depuis le lot P15).
 *
 * Tant qu'une décision y figure, son réglage n'a pas d'effet ; si son `disagreesOn` n'est pas nul, la
 * comparaison la note « non mesurée », sans échec (les confirmations et les entrées à une option,
 * `disagreesOn` nul, n'apparaissent pas au rapport). Si le moteur la consulte quand même, la
 * comparaison échoue (il faut la retirer d'ici). Une fois retirée, ses jours de désaccord sont
 * contrôlés (`disagreesOn`), et le méta-test de fichiers exige son test sans base
 * (`packages/liturgy-engine/test/rubric-decisions/<id>.test.ts`).
 *
 * Les entrées hors de la phase 2 (phases 3 et 5, hors phase, propres locaux) n'y sont pas : elles n'ont
 * pas de point de décision avant leur phase. Celles dont le point est écrit et mesuré sont nommées par
 * `DECISION_POINTS_OUTSIDE_PHASE_2` ; écrit, mais pas encore vu par la comparaison, par
 * `DECISION_POINTS_NOT_MEASURED`. Un méta-test exige que toute décision consultée soit dans un de ces cas
 * (`tools/reference/test/liturgy/decision-register-files.test.ts`).
 */
import { getRubricDecision, type RubricDecisionId } from './decision-register.ts';

/** Décisions de la phase 2 sans point de décision écrit, par groupe du registre. */
export const DECISION_POINTS_PENDING: readonly RubricDecisionId[] = [
  // Tous écrits. Calendrier, commémoraisons, messe : lots P09 à P12 (massPrecedenceRanks,
  // papalCoronationAnniversary et les dix décisions de la messe au lot P12), puis
  // secretPostcommunionCommemorations et coronationOnMissionSunday (relecture de P13). Textes :
  // nonRubrica1960Condition (lot P13). Couleur : les huit écrits au lot P14 et à sa relecture
  // (roseVestments, dayColorSource, triduumOfficeColor, easterVigilMassColor,
  // pentecostVigilOfficeColor, sacredHeartColor, dedicationFeasts, trinityAndCorpusChristiColor).
];

/** Décisions hors de la phase 2 dont le point est écrit et mesuré : l'ordinaire de la messe (phase 3). */
export const DECISION_POINTS_OUTSIDE_PHASE_2: readonly RubricDecisionId[] = ['lowMassIncensation'];

/**
 * Décisions de l'office (phase 5) dont le point est écrit, mais dont l'impact n'est pas mesuré. La comparaison du
 * calendrier et de la messe (`liturgie:comparer`) ne compose aucune heure ; celle des heures (`--hours`) voit les textes
 * de Complies sous les réglages courants, mais n'essaie pas une option (`--decision`). Une entrée passe dans `DECISION_POINTS_OUTSIDE_PHASE_2` avec sa ligne d'impact et
 * ses jours de désaccord au registre, jamais avant : les méta-tests du registre et du dossier les exigent.
 */
export const DECISION_POINTS_NOT_MEASURED: readonly RubricDecisionId[] = [
  // Litanies à la fin de Laudes : `office/litany-days.ts` (lot L8).
  'aprilRogationLitanies',
  // Antiennes du Nunc dimíttis : `office/compline/compline-texts.ts` (lot L9).
  'easterOctaveNuncDimittis',
  // Antienne du Magníficat : `office/lauds-vespers/gospel-canticle.ts` (lot L10).
  'fridayBeforePentecostMagnificat',
];

const PENDING = new Set<string>(DECISION_POINTS_PENDING);

/**
 * Vrai si le point de décision est écrit et vu par la comparaison : décision de la phase 2, hors de
 * `DECISION_POINTS_PENDING`, ou nommée par `DECISION_POINTS_OUTSIDE_PHASE_2`.
 * @param id Décision du registre.
 */
export function hasDecisionPoint(id: RubricDecisionId): boolean {
  if (DECISION_POINTS_OUTSIDE_PHASE_2.includes(id)) return true;
  return getRubricDecision(id).phase === 2 && !PENDING.has(id);
}
