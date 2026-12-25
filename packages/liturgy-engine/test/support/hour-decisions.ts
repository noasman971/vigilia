// Traces et règles d'une décision du registre dans l'office d'une heure (lot L7).
import type { HourOffice } from '../../src/office/office-types.ts';
import type { RubricDecisionId } from '../../src/rubric-decisions/decision-register.ts';

/**
 * Décision consultée par une heure : ses traces, sous une forme courte, et les règles notées avec elle.
 * @param office Office de l'heure.
 * @param decisionId Décision.
 */
export function describeHourDecision(office: HourOffice, decisionId: RubricDecisionId) {
  const { decisions, steps } = office.explanation;
  return {
    traces: decisions
      .filter((decision) => decision.decisionId === decisionId)
      .map(({ option, outcomes, optionsDisagree }) => ({ option, outcomes, optionsDisagree })),
    rules: steps.filter(({ decision }) => decision?.decisionId === decisionId).map(({ ruleId }) => ruleId),
  };
}

/** Décision jamais consultée. */
export const NOT_CONSULTED = { traces: [], rules: [] };
