/**
 * Ce que lit Prime hors de ses psaumes (lot L14 ; `docs/office.md`, section 9) : le contexte des petites heures, et la
 * [Rule] de l'office commémoré, que le verset du répons bref regarde.
 */
import type { ExplanationParameters } from '../../explanation/explanation-step.ts';
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import type { PRIME_RULES } from '../../explanation/rule-catalogue-office-prime.ts';
import type { MinorHourContext } from '../minor-hours/minor-hour-context.ts';
import type { HourRules } from '../office-types.ts';

/** Contexte de Prime. */
export type PrimeContext = MinorHourContext & { readonly rules: Pick<HourRules, 'commemoration'> };

/** Règle de Prime. */
export type PrimeRuleId = keyof typeof PRIME_RULES;

/**
 * Note une règle, une fois par heure pour les mêmes paramètres.
 * @param context Contexte de Prime.
 * @param ruleId Règle.
 * @param parameters Paramètres de sa phrase.
 */
export function notePrimeRule(
  { texts }: Pick<PrimeContext, 'texts'>,
  ruleId: PrimeRuleId,
  parameters: ExplanationParameters = {},
): void {
  noteRuleOnce(texts.reader.decisions.recorder, ruleId, parameters);
}
