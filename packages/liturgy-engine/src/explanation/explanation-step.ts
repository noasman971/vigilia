/**
 * Étapes de l'explication (ADR 0008, sections 3.1 et 3.6). Chaque calcul note ce qu'il applique : une
 * règle du catalogue, ses paramètres, et la décision du registre qu'elle a consultée. Le moteur ne
 * fabrique aucune phrase.
 *
 * Le carnet (`ExplanationRecorder`) est local à un calcul : une mutation locale, un résultat
 * déterministe. Il garde aussi chaque décision appliquée (`applyDecision`), dans l'ordre : ce sont les
 * traces que la comparaison lit pour attribuer un écart avec DO à sa décision (section 7.5). Ses listes
 * sont en lecture seule pour l'appelant, et la fonction qui note une trace n'est pas dans l'index : une
 * trace vient d'un point de décision. Ces garde-fous évitent une erreur ; ils n'arrêtent pas un
 * contournement voulu (conversion de type).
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

/**
 * Carnet d'un calcul : étapes et décisions appliquées, dans l'ordre. Listes en lecture seule pour
 * l'appelant : seuls `recordStep` et `applyDecision` y écrivent.
 */
export type ExplanationRecorder = {
  readonly steps: readonly ExplanationStep[];
  readonly decisions: readonly AppliedDecision[];
};

/** Le même carnet, vu par les deux fonctions qui y écrivent. */
type WritableRecorder = { readonly steps: ExplanationStep[]; readonly decisions: AppliedDecision[] };

/** Carnet vide, pour un calcul. */
export function createExplanationRecorder(): ExplanationRecorder {
  return { steps: [], decisions: [] };
}

/**
 * Note une décision appliquée. Interne au moteur : seul `applyDecision` l'appelle, et l'index public ne
 * l'exporte pas (une trace doit venir d'un point de décision).
 * @param recorder Carnet du calcul.
 * @param decision Décision appliquée.
 */
export function recordAppliedDecision(recorder: ExplanationRecorder, decision: AppliedDecision): void {
  (recorder as WritableRecorder).decisions.push(decision);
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
 * (`decisionIds`), et la décision doit avoir été appliquée dans ce calcul (la trace même que
 * `applyDecision` a notée au carnet, pas une copie). Rend `null` si l'étape est valable. Interne au
 * moteur (`recordStep`), absent de l'index public ; sans effet, testée avec une entrée factice.
 * @param recorder Carnet du calcul.
 * @param ruleId Règle de l'étape.
 * @param entry Entrée du catalogue de cette règle.
 * @param decision Décision portée, ou `null`.
 */
export function describeStepDecisionProblem(
  recorder: ExplanationRecorder,
  ruleId: string,
  entry: RuleCatalogueEntry,
  decision: AppliedDecision | null,
): string | null {
  if (decision === null) return null;
  if (!entry.decisionIds.some((id) => id === decision.decisionId)) {
    return `La règle ${ruleId} ne déclare pas la décision ${decision.decisionId} (decisionIds du catalogue).`;
  }
  if (recorder.decisions.includes(decision)) return null;
  return `Décision ${decision.decisionId} non appliquée dans ce calcul (applyDecision).`;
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
  const problem = describeStepDecisionProblem(recorder, ruleId, getRuleCatalogueEntry(ruleId), decision);
  if (problem !== null) throw new Error(problem);
  const step: ExplanationStep = { ruleId, parameters: { ...parameters }, decision };
  (recorder as WritableRecorder).steps.push(step);
  return step;
}
