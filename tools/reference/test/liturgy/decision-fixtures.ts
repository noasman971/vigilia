// Registre factice pour les tests de la comparaison : décisions inventées (« fictaDecisio »…), sans
// lien avec le registre du moteur, dont tous les points de décision de la phase 2 attendent encore.
import type { DecisionRegisterView, DecisionView } from '../../src/liturgy/decision-register-view.ts';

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
