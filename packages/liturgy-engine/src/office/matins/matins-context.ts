/**
 * Ce que lit Matines (lot L12 ; `docs/office.md`, section 5) : la même part de `HourContext` que les petites heures.
 * Chaque partie est une fonction pure de ce contexte.
 */
import type { ExplanationParameters } from '../../explanation/explanation-step.ts';
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import type { MATINS_RULES } from '../../explanation/rule-catalogue-office-matins.ts';
import type { AppliedDecision } from '../../rubric-decisions/decision-types.ts';
import type { MinorHourContext } from '../minor-hours/minor-hour-context.ts';

/** Contexte de Matines. */
export type MatinsContext = MinorHourContext;

/** Règle de Matines. */
export type MatinsRuleId = keyof typeof MATINS_RULES;

/** Rang d'un nocturne. */
export type NocturnNumber = 1 | 2 | 3;

/**
 * Note une règle, une fois par heure pour les mêmes paramètres.
 * @param context Contexte de l'heure.
 * @param ruleId Règle.
 * @param parameters Paramètres de sa phrase.
 * @param decision Décision que la règle vient de consulter, ou `null`.
 */
export function noteMatinsRule(
  { texts }: MatinsContext,
  ruleId: MatinsRuleId,
  parameters: ExplanationParameters = {},
  decision: AppliedDecision | null = null,
): void {
  noteRuleOnce(texts.reader.decisions.recorder, ruleId, parameters, decision);
}

/** Temps pascal après l'octave de Pâques, jusqu'à la vigile de la Pentecôte. */
export const isPaschaltideAfterOctave = ({ office }: MatinsContext): boolean =>
  /^Pasc[1-6]/.test(office.week);

/** Pâques, la Pentecôte et leurs octaves. */
export const isEasterOrPentecostWeek = ({ office }: MatinsContext): boolean => /^Pasc[07]/.test(office.week);
