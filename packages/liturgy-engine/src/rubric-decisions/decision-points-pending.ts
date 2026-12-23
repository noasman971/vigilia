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
 * pas de point de décision avant leur phase.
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

const PENDING = new Set<string>(DECISION_POINTS_PENDING);

/**
 * Vrai si le point de décision est écrit : décision de la phase 2, hors de `DECISION_POINTS_PENDING`.
 * Une entrée hors de la phase 2 n'a pas de point de décision avant sa phase.
 * @param id Décision du registre.
 */
export function hasDecisionPoint(id: RubricDecisionId): boolean {
  return getRubricDecision(id).phase === 2 && !PENDING.has(id);
}
