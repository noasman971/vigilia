/** Étape notée une seule fois par calcul : à l'office, une même règle revient à chaque psaume ou à chaque section. */
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import {
  listRecordedSteps,
  recordStep,
  type ExplanationParameters,
  type ExplanationRecorder,
} from './explanation-step.ts';
import type { RuleId } from './rule-catalogue.ts';

const describeParameters = (parameters: ExplanationParameters): string =>
  JSON.stringify(Object.entries(parameters));

/**
 * Note une règle, sauf si elle l'est déjà avec les mêmes paramètres.
 * @param recorder Carnet de l'heure.
 * @param ruleId Règle.
 * @param parameters Paramètres de sa phrase.
 * @param decision Décision que la règle vient de consulter, ou `null`.
 */
export function noteRuleOnce(
  recorder: ExplanationRecorder,
  ruleId: RuleId,
  parameters: ExplanationParameters = {},
  decision: AppliedDecision | null = null,
): void {
  const described = describeParameters(parameters);
  const isNoted = listRecordedSteps(recorder).some(
    (step) => step.ruleId === ruleId && describeParameters(step.parameters) === described,
  );
  if (!isNoted) recordStep(recorder, ruleId, parameters, decision);
}
