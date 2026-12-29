/**
 * Ce que lit Matines (lots L12 et L13 ; `docs/office.md`, section 5) : la même part de `HourContext` que les petites
 * heures, et la règle du commun.
 * Chaque partie est une fonction pure de ce contexte.
 */
import type { ExplanationParameters } from '../../explanation/explanation-step.ts';
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import type { MATINS_RULES } from '../../explanation/rule-catalogue-office-matins.ts';
import type { AppliedDecision } from '../../rubric-decisions/decision-types.ts';
import type { MinorHourContext } from '../minor-hours/minor-hour-context.ts';
import type { HourRules } from '../office-types.ts';
import { isLittleOffice } from '../texts/office-day.ts';

/** Contexte de Matines. La leçon du mois, le samedi de la Vierge, se lit dans la règle du commun. */
export type MatinsContext = Omit<MinorHourContext, 'rules'> & {
  readonly rules: Pick<HourRules, 'office' | 'exCommune' | 'commune'>;
};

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

/**
 * Temps pascal après l'octave de Pâques, jusqu'à la vigile de la Pentecôte : antiennes et verset du nocturne y changent. Pas
 * au Petit Office (`sm` l. 293, 376), qui les garde toute l'année.
 */
export const isPaschaltideAfterOctave = ({ office, texts }: MatinsContext): boolean =>
  /^Pasc[1-6]/.test(office.week) && !isLittleOffice(texts.day);
