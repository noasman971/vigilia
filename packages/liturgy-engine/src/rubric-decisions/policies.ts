/**
 * Politiques de rubriques (ADR 0008, section 7.2) : quelle option chaque décision prend.
 *
 * - `divinum-officium` : `do` partout ;
 * - `written-rubrics` : `writtenRubricsOption ?? do`, quel que soit l'état ;
 * - `current` : l'option de l'état quand il est `decided` ou `provisional`, sinon `do` ;
 * - `overrides` passe avant la politique, pour essayer une option.
 *
 * Changer une décision ne réécrit pas le moteur : on change son état dans le registre.
 */
import type { EngineSettings, RubricPolicyId } from '../settings.ts';
import {
  getRubricDecision,
  type RubricDecisionId,
  type RubricDecisionOptionId,
} from './decision-register.ts';
import type { RubricDecision } from './decision-types.ts';

/**
 * Option d'une entrée sous une politique, sans tenir compte des options imposées.
 * @param decision Entrée du registre.
 * @param policy Politique.
 */
export function selectPolicyOption(decision: RubricDecision, policy: RubricPolicyId): string {
  if (policy === 'divinum-officium') return decision.doOption;
  if (policy === 'written-rubrics') return decision.writtenRubricsOption ?? decision.doOption;
  return decision.status.state === 'pending' ? decision.doOption : decision.status.option;
}

/**
 * Réglage courant d'une entrée : son option sous la politique `current`.
 * @param decision Entrée du registre.
 */
export function describeCurrentOption(decision: RubricDecision): string {
  return selectPolicyOption(decision, 'current');
}

/** Option prise par une décision, et son origine. */
export type SelectedDecisionOption<Id extends RubricDecisionId> = {
  readonly option: RubricDecisionOptionId<Id>;
  /** Vrai si l'option vient de `overrides`. */
  readonly isOverride: boolean;
};

/**
 * Option que prend une décision avec ces réglages : l'option imposée, sinon celle de la politique.
 * @param id Décision du registre.
 * @param settings Réglages du calcul.
 * @throws Error si l'option imposée n'est pas une option de la décision (réglages non contrôlés).
 */
export function selectDecisionOption<Id extends RubricDecisionId>(
  id: Id,
  settings: EngineSettings,
): SelectedDecisionOption<Id> {
  const decision = getRubricDecision(id);
  const override = settings.overrides[id];
  if (override !== undefined && !Object.hasOwn(decision.options, override)) {
    throw new Error(`Option imposée inconnue pour ${id} : « ${override} ».`);
  }
  const option = override ?? selectPolicyOption(decision, settings.policy);
  return { option: option as RubricDecisionOptionId<Id>, isOverride: override !== undefined };
}
