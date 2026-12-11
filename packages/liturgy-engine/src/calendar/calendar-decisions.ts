/**
 * Points de décision du calendrier (lot P09) : `applyDecision`, puis la trace qu'il vient de noter, pour
 * que l'étape de l'explication la porte (`recordStep`).
 */
import { findLastAppliedDecision, type ExplanationRecorder } from '../explanation/explanation-step.ts';
import {
  applyDecision,
  type DecisionContext,
  type DecisionOutcomes,
} from '../rubric-decisions/apply-decision.ts';
import type { RubricDecisionId } from '../rubric-decisions/decision-register.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';

/** Issue d'un point de décision, et sa trace. */
export type DecidedValue<T> = { readonly value: T; readonly decision: AppliedDecision };

function readTrace(recorder: ExplanationRecorder, id: RubricDecisionId): AppliedDecision {
  const decision = findLastAppliedDecision(recorder, id);
  if (decision === null) throw new Error(`Trace de ${id} absente après applyDecision.`);
  return decision;
}

/**
 * Applique une décision et rend son issue avec sa trace.
 * @param id Décision du registre.
 * @param outcomes Issue de chaque option.
 * @param context Réglages et carnet.
 * @param describe Description courte d'une issue.
 */
export function decideWithTrace<Id extends RubricDecisionId, T>(
  id: Id,
  outcomes: DecisionOutcomes<Id, T>,
  context: DecisionContext,
  describe: (value: T) => string,
): DecidedValue<T> {
  const value = applyDecision(id, outcomes, context, describe);
  return { value, decision: readTrace(context.recorder, id) };
}

/**
 * Applique une confirmation (une seule option, `do`) : l'issue est celle du calcul. `applyDecision`
 * refuse une décision qui a d'autres options.
 * @param id Décision du registre, à une seule option.
 * @param value Issue du calcul.
 * @param context Réglages et carnet.
 * @param describe Description courte de l'issue.
 */
export function confirmWithTrace<Id extends RubricDecisionId, T>(
  id: Id,
  value: T,
  context: DecisionContext,
  describe: (value: T) => string,
): DecidedValue<T> {
  const outcomes = { do: () => value } as unknown as DecisionOutcomes<Id, T>;
  return decideWithTrace(id, outcomes, context, describe);
}
