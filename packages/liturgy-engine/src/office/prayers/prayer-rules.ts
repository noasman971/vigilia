/** Étapes de l'explication notées par les psaumes et les prières de l'office (préfixe `psalmody.`). */
import {
  listRecordedSteps,
  recordStep,
  type ExplanationParameters,
  type ExplanationRecorder,
} from '../../explanation/explanation-step.ts';
import type { PSALMODY_RULES } from '../../explanation/rule-catalogue-office-psalmody.ts';

/** Règle des psaumes et des prières. */
export type PsalmodyRuleId = keyof typeof PSALMODY_RULES;

const describeParameters = (parameters: ExplanationParameters): string =>
  JSON.stringify(Object.entries(parameters));

/**
 * Note une règle, une seule fois par heure pour les mêmes paramètres : la même doxologie revient à chaque psaume.
 * @param recorder Carnet de l'heure.
 * @param ruleId Règle.
 * @param parameters Paramètres de sa phrase.
 */
export function notePsalmodyRule(
  recorder: ExplanationRecorder,
  ruleId: PsalmodyRuleId,
  parameters: ExplanationParameters = {},
): void {
  const described = describeParameters(parameters);
  const isNoted = listRecordedSteps(recorder).some(
    (step) => step.ruleId === ruleId && describeParameters(step.parameters) === described,
  );
  if (!isNoted) recordStep(recorder, ruleId, parameters);
}
