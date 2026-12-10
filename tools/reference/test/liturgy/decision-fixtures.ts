// Registre factice pour les tests de la comparaison : décisions inventées (« fictaDecisio »…), sans
// lien avec le registre du moteur, dont tous les points de décision de la phase 2 attendent encore.
import type { DecisionRegisterView, DecisionView } from '../../src/liturgy/decision-register-view.ts';
import type { AppliedDecisionTrace } from '../../src/liturgy/vigilia-side.ts';

/** Décision provisoire, point écrit, réglée sur « rubricae », jours de désaccord mesurés. */
export const FICTA_DECISIO: DecisionView = {
  id: 'fictaDecisio',
  options: ['do', 'rubricae'],
  state: 'provisional',
  currentOption: 'rubricae',
  hasDecisionPoint: true,
  disagreesOn: { kind: 'measured', expectedCount: null },
};

/** Décision prise, point écrit, réglée sur « rubricae », un jour de désaccord listé. */
export const CERTA_DECISIO: DecisionView = {
  id: 'certaDecisio',
  options: ['do', 'rubricae'],
  state: 'decided',
  currentOption: 'rubricae',
  hasDecisionPoint: true,
  disagreesOn: { kind: 'dates', dates: ['2030-01-01', '2051-01-01'] },
};

/** Décision provisoire à trois options, réglée sur « configurata » (comme le couronnement du pape). */
export const TRES_DECISIO: DecisionView = {
  id: 'tresDecisio',
  options: ['do', 'alia', 'configurata'],
  state: 'provisional',
  currentOption: 'configurata',
  hasDecisionPoint: true,
  disagreesOn: { kind: 'measured', expectedCount: null },
};

/** Question ouverte, point de décision pas encore écrit : non mesurée. */
export const EXPECTANS_DECISIO: DecisionView = {
  id: 'expectansDecisio',
  options: ['do', 'rubricae'],
  state: 'pending',
  currentOption: 'do',
  hasDecisionPoint: false,
  disagreesOn: { kind: 'measured', expectedCount: 4 },
};

/** Confirmation : une option, jamais de désaccord. */
export const CONFIRMATIO: DecisionView = {
  id: 'confirmatio',
  options: ['do'],
  state: 'provisional',
  currentOption: 'do',
  hasDecisionPoint: true,
  disagreesOn: null,
};

/**
 * Registre factice.
 * @param decisions Décisions ; par défaut, celles qui ne demandent aucune trace (fictaDecisio,
 *   expectansDecisio, confirmatio).
 */
export function createFixtureDecisions(
  decisions: readonly DecisionView[] = [FICTA_DECISIO, EXPECTANS_DECISIO, CONFIRMATIO],
): DecisionRegisterView {
  return new Map(decisions.map((decision) => [decision.id, decision]));
}

/**
 * Trace d'une décision factice à deux options (`do`, `rubricae`), issues de remplissage.
 * @param decisionId Décision.
 * @param option Option prise.
 * @param optionsDisagree Vrai : les deux issues diffèrent (sinon, toutes deux « Textus primus »).
 */
export function createTrace(
  decisionId: string,
  option = 'rubricae',
  optionsDisagree = true,
): AppliedDecisionTrace {
  const rubricae = optionsDisagree ? 'Textus secundus' : 'Textus primus';
  return { decisionId, option, outcomes: { do: 'Textus primus', rubricae }, optionsDisagree };
}
