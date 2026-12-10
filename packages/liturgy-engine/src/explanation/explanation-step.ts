/**
 * Étapes de l'explication (ADR 0008, sections 3.1 et 3.6). Chaque calcul note ce qu'il applique : une
 * règle du catalogue, ses paramètres, et la décision du registre qu'elle a consultée. Le moteur ne
 * fabrique aucune phrase.
 *
 * Le carnet (`ExplanationRecorder`) est local à un calcul : une mutation locale, un résultat
 * déterministe. Il garde aussi chaque décision appliquée (`applyDecision`), dans l'ordre : ce sont les
 * traces que la comparaison lit pour attribuer un écart avec DO à sa décision (section 7.5).
 */
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import { getRuleCatalogueEntry, type RuleCatalogueEntry, type RuleId } from './rule-catalogue.ts';

/** Paramètres d'une étape, rendus dans le modèle de phrase de sa règle. */
export type ExplanationParameters = Readonly<Record<string, string | number | boolean>>;

/** Une étape : règle appliquée, paramètres, décision consultée (ou `null`). */
export type ExplanationStep = {
  readonly ruleId: RuleId;
  readonly parameters: ExplanationParameters;
  readonly decision: AppliedDecision | null;
};

/** Carnet d'un calcul : étapes et décisions appliquées, dans l'ordre. */
export type ExplanationRecorder = {
  readonly steps: ExplanationStep[];
  readonly decisions: AppliedDecision[];
};

/** Carnet vide, pour un calcul. */
export function createExplanationRecorder(): ExplanationRecorder {
  return { steps: [], decisions: [] };
}

/**
 * Note une décision appliquée (appelé par `applyDecision`).
 * @param recorder Carnet du calcul.
 * @param decision Décision appliquée.
 */
export function recordAppliedDecision(recorder: ExplanationRecorder, decision: AppliedDecision): void {
  recorder.decisions.push(decision);
}

/**
 * Dernière application d'une décision dans ce calcul, ou `null`.
 * @param recorder Carnet du calcul.
 * @param decisionId Décision du registre.
 */
export function findLastAppliedDecision(
  recorder: ExplanationRecorder,
  decisionId: string,
): AppliedDecision | null {
  return recorder.decisions.findLast((decision) => decision.decisionId === decisionId) ?? null;
}

/**
 * Problème d'une étape qui porte une décision : la règle doit la déclarer dans le catalogue
 * (`decisionIds`). Rend `null` si l'étape est valable.
 * @param ruleId Règle de l'étape.
 * @param entry Entrée du catalogue de cette règle.
 * @param decision Décision portée, ou `null`.
 */
export function describeStepDecisionProblem(
  ruleId: string,
  entry: RuleCatalogueEntry,
  decision: AppliedDecision | null,
): string | null {
  if (decision === null) return null;
  if (entry.decisionIds.some((id) => id === decision.decisionId)) return null;
  return `La règle ${ruleId} ne déclare pas la décision ${decision.decisionId} (decisionIds du catalogue).`;
}

/**
 * Note une étape.
 * @param recorder Carnet du calcul.
 * @param ruleId Règle appliquée.
 * @param parameters Paramètres de la phrase.
 * @param decision Décision consultée par la règle, déjà appliquée dans ce calcul (`findLastAppliedDecision`).
 * @throws Error si la règle ne déclare pas la décision, ou si la décision n'a pas été appliquée ici.
 */
export function recordStep(
  recorder: ExplanationRecorder,
  ruleId: RuleId,
  parameters: ExplanationParameters = {},
  decision: AppliedDecision | null = null,
): ExplanationStep {
  const problem = describeStepDecisionProblem(ruleId, getRuleCatalogueEntry(ruleId), decision);
  if (problem !== null) throw new Error(problem);
  if (decision !== null && !recorder.decisions.includes(decision)) {
    throw new Error(`Décision ${decision.decisionId} non appliquée dans ce calcul (applyDecision).`);
  }
  const step: ExplanationStep = { ruleId, parameters: { ...parameters }, decision };
  recorder.steps.push(step);
  return step;
}
