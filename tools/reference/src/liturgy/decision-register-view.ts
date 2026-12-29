/**
 * Ce que la comparaison lit du registre des décisions de rubriques (ADR 0008, sections 7.5 et 8.7) :
 * options, état, réglage courant, point de décision écrit ou non, jours de désaccord. Vue construite
 * depuis le registre du moteur (`ENGINE_DECISION_REGISTER`) ; les tests en passent une factice.
 *
 * Un point de décision est « écrit » quand la décision est de la phase 2 et n'est plus dans
 * `DECISION_POINTS_PENDING` (lot P08, étape 4). Avant, elle n'entre pas dans `decisionDisagreements`
 * (« non mesurée » si son `disagreesOn` n'est pas nul), et une trace d'elle est une erreur (retirer
 * l'entrée de la liste).
 *
 * Les décisions des heures de l'office (`DECISION_POINTS_OF_THE_HOURS`, phase 5) ont leur point, mais le calendrier et la
 * messe ne les consultent jamais : pour cette vue, il n'est pas écrit. Leurs écarts sont ceux de `--hours`, et leurs jours
 * sont vérifiés avec la base (`packages/liturgy-cli/test-content/hour-decision-days.test.ts`).
 */
import {
  RUBRIC_DECISIONS,
  describeCurrentOption,
  hasDecisionPoint,
  isDecisionOfTheHours,
  type RubricDecision,
  type RubricDecisionId,
} from '@vigilia/liturgy-engine';

/** Jours où les options divergent, vus par la comparaison. */
export type DecisionDisagreementDays =
  | { readonly kind: 'dates'; readonly dates: readonly string[] }
  | { readonly kind: 'measured'; readonly expectedCount: number | null };

/** Une décision, vue par la comparaison. */
export type DecisionView = {
  readonly id: string;
  readonly options: readonly string[];
  readonly state: 'pending' | 'provisional' | 'decided';
  /** Option sous la politique `current`. */
  readonly currentOption: string;
  readonly hasDecisionPoint: boolean;
  readonly disagreesOn: DecisionDisagreementDays | null;
};

/** Le registre vu par la comparaison, par identifiant. */
export type DecisionRegisterView = ReadonlyMap<string, DecisionView>;

function describeDisagreementDays(decision: RubricDecision): DecisionDisagreementDays | null {
  const days = decision.disagreesOn;
  if (days === null) return null;
  return days.kind === 'dates'
    ? { kind: 'dates', dates: days.dates }
    : { kind: 'measured', expectedCount: days.expectedCount };
}

/**
 * Vue d'un registre.
 * @param decisions Entrées du registre.
 * @param isPointWritten Vrai si le point de décision de l'entrée est écrit.
 */
export function createDecisionRegisterView(
  decisions: readonly RubricDecision[],
  isPointWritten: (decision: RubricDecision) => boolean,
): DecisionRegisterView {
  return new Map(
    decisions.map((decision): [string, DecisionView] => [
      decision.id,
      {
        id: decision.id,
        options: Object.keys(decision.options),
        state: decision.status.state,
        currentOption: describeCurrentOption(decision),
        hasDecisionPoint: isPointWritten(decision),
        disagreesOn: describeDisagreementDays(decision),
      },
    ]),
  );
}

/** Une décision des heures n'a ni point ni jours à mesurer pour le calendrier et la messe. */
function hideDaysOfTheHours(decision: RubricDecision): RubricDecision {
  return isDecisionOfTheHours(decision.id as RubricDecisionId)
    ? { ...decision, disagreesOn: null }
    : decision;
}

/** Le registre du moteur (`decision-register.ts`, `decision-points-pending.ts`), vu du calendrier et de la messe. */
export const ENGINE_DECISION_REGISTER: DecisionRegisterView = createDecisionRegisterView(
  RUBRIC_DECISIONS.map(hideDaysOfTheHours),
  ({ id }) => hasDecisionPoint(id as RubricDecisionId) && !isDecisionOfTheHours(id as RubricDecisionId),
);

/**
 * Problème d'une option imposée par `--decision id=option`, ou `null` : décision inconnue, option
 * inconnue, décision des heures seules, ou point pas encore écrit (l'option n'aurait aucun effet).
 * @param view Registre.
 * @param decisionId Décision demandée.
 * @param option Option demandée.
 */
export function describeDecisionOptionProblem(
  view: DecisionRegisterView,
  decisionId: string,
  option: string,
): string | null {
  const decision = view.get(decisionId);
  if (decision === undefined) return `décision inconnue : « ${decisionId} » (docs/decisions-rubriques.md)`;
  if (!decision.options.includes(option)) {
    return `option inconnue pour ${decisionId} : « ${option} » (options : ${decision.options.join(', ')})`;
  }
  if (isDecisionOfTheHours(decisionId as RubricDecisionId)) {
    return `${decisionId} ne joue que dans les heures de l'office : l'option ne changerait ni le calendrier ni la messe`;
  }
  if (!decision.hasDecisionPoint) {
    return `${decisionId} n'a pas encore de point de décision dans le moteur : l'option n'aurait aucun effet`;
  }
  return null;
}
