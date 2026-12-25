/** Étapes de l'explication notées par les psaumes et les prières de l'office (préfixe `psalmody.`). */
import type { ExplanationParameters, ExplanationRecorder } from '../../explanation/explanation-step.ts';
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import type { PSALMODY_RULES } from '../../explanation/rule-catalogue-office-psalmody.ts';

/** Règle des psaumes et des prières. */
export type PsalmodyRuleId = keyof typeof PSALMODY_RULES;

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
  noteRuleOnce(recorder, ruleId, parameters);
}
