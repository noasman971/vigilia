/**
 * Étapes de l'explication (ADR 0008, sections 3.1 et 3.6). Chaque calcul note ce qu'il applique : une
 * règle du catalogue, ses paramètres, et la décision du registre qu'elle a consultée. Le moteur ne
 * fabrique aucune phrase.
 *
 * Le carnet (`ExplanationRecorder`) est local à un calcul : une mutation locale, un résultat
 * déterministe. Il garde aussi chaque décision appliquée (`applyDecision`), dans l'ordre : ce sont les
 * traces que la comparaison lit pour attribuer un écart avec DO à sa décision (section 7.5).
 *
 * Le carnet est opaque. Son contenu est dans une table interne, que seul ce module lit et écrit. Un
 * objet écrit à la main n'est pas un carnet : un littéral est refusé à la compilation (marque
 * `recorderBrand`, non exportée) ; une copie par décomposition (`{ ...carnet }`) ou un objet converti
 * (`as`) passent la compilation, mais chaque fonction du carnet les refuse à l'exécution. Les listes
 * se lisent par copie (`listRecordedSteps`, `listAppliedDecisions`), et les étapes et traces sont
 * gelées : rien de ce que l'appelant reçoit ne change le carnet. Une trace n'y entre que par
 * `recordAppliedDecision`, que seul `applyDecision` appelle et que l'index public n'exporte pas (le
 * champ `exports` du paquet n'expose pas ce fichier).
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

/** Marque du carnet : sans ce symbole, qui n'existe qu'en type et n'est pas exporté, pas de carnet. */
declare const recorderBrand: unique symbol;

/**
 * Carnet d'un calcul, opaque : il ne vient que de `createExplanationRecorder`. Son contenu se lit par
 * `listRecordedSteps` et `listAppliedDecisions` ; seuls `recordStep` et `applyDecision` y écrivent.
 */
export type ExplanationRecorder = { readonly [recorderBrand]: 'ExplanationRecorder' };

/** Contenu d'un carnet : étapes et décisions appliquées, dans l'ordre. */
type RecorderContent = { readonly steps: ExplanationStep[]; readonly decisions: AppliedDecision[] };

/** Contenu de chaque carnet créé par `createExplanationRecorder`. */
const recorderContents = new WeakMap<ExplanationRecorder, RecorderContent>();

/**
 * Contenu d'un carnet.
 * @throws Error si l'objet ne vient pas de `createExplanationRecorder` (littéral converti, copie).
 */
function readRecorderContent(recorder: ExplanationRecorder): RecorderContent {
  const content = recorderContents.get(recorder);
  if (content === undefined) {
    throw new Error(
      'Carnet inconnu : un carnet ne vient que de createExplanationRecorder (ni copie, ni littéral).',
    );
  }
  return content;
}

/** Carnet vide, pour un calcul. */
export function createExplanationRecorder(): ExplanationRecorder {
  const recorder = Object.freeze({}) as ExplanationRecorder;
  recorderContents.set(recorder, { steps: [], decisions: [] });
  return recorder;
}

/**
 * Étapes notées, dans l'ordre (copie : la modifier ne change pas le carnet).
 * @param recorder Carnet du calcul.
 * @throws Error si le carnet est inconnu.
 */
export function listRecordedSteps(recorder: ExplanationRecorder): readonly ExplanationStep[] {
  return [...readRecorderContent(recorder).steps];
}

/**
 * Décisions appliquées, dans l'ordre (copie) : les traces que lit la comparaison (ADR 0008, 7.5).
 * @param recorder Carnet du calcul.
 * @throws Error si le carnet est inconnu.
 */
export function listAppliedDecisions(recorder: ExplanationRecorder): readonly AppliedDecision[] {
  return [...readRecorderContent(recorder).decisions];
}

/**
 * Nombre d'entrées du carnet (étapes et décisions). Interne au moteur : `applyDecision` vérifie ainsi
 * qu'une issue n'a rien noté.
 * @param recorder Carnet du calcul.
 */
export function countRecordedEntries(recorder: ExplanationRecorder): number {
  const content = readRecorderContent(recorder);
  return content.steps.length + content.decisions.length;
}

/**
 * Note une décision appliquée. Interne au moteur : seul `applyDecision` l'appelle, et l'index public ne
 * l'exporte pas (une trace doit venir d'un point de décision).
 * @param recorder Carnet du calcul.
 * @param decision Décision appliquée (gelée par `applyDecision`).
 */
export function recordAppliedDecision(recorder: ExplanationRecorder, decision: AppliedDecision): void {
  readRecorderContent(recorder).decisions.push(decision);
}

/**
 * Dernière application d'une décision dans ce calcul, ou `null`.
 * @param recorder Carnet du calcul.
 * @param decisionId Décision du registre.
 * @throws Error si le carnet est inconnu.
 */
export function findLastAppliedDecision(
  recorder: ExplanationRecorder,
  decisionId: string,
): AppliedDecision | null {
  const decisions = readRecorderContent(recorder).decisions;
  return decisions.findLast((decision) => decision.decisionId === decisionId) ?? null;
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
 * @throws Error si le carnet est inconnu.
 */
export function describeStepDecisionProblem(
  recorder: ExplanationRecorder,
  ruleId: string,
  entry: RuleCatalogueEntry,
  decision: AppliedDecision | null,
): string | null {
  const decisions = readRecorderContent(recorder).decisions;
  if (decision === null) return null;
  if (!entry.decisionIds.some((id) => id === decision.decisionId)) {
    return `La règle ${ruleId} ne déclare pas la décision ${decision.decisionId} (decisionIds du catalogue).`;
  }
  if (decisions.includes(decision)) return null;
  return `Décision ${decision.decisionId} non appliquée dans ce calcul (applyDecision).`;
}

/**
 * Note une étape (gelée, paramètres copiés).
 * @param recorder Carnet du calcul.
 * @param ruleId Règle appliquée.
 * @param parameters Paramètres de la phrase.
 * @param decision Décision consultée par la règle, déjà appliquée dans ce calcul (`findLastAppliedDecision`).
 * @throws Error si le carnet est inconnu, si la règle ne déclare pas la décision, ou si la décision n'a
 *   pas été appliquée ici.
 */
export function recordStep(
  recorder: ExplanationRecorder,
  ruleId: RuleId,
  parameters: ExplanationParameters = {},
  decision: AppliedDecision | null = null,
): ExplanationStep {
  const problem = describeStepDecisionProblem(recorder, ruleId, getRuleCatalogueEntry(ruleId), decision);
  if (problem !== null) throw new Error(problem);
  const step: ExplanationStep = Object.freeze({
    ruleId,
    parameters: Object.freeze({ ...parameters }),
    decision,
  });
  readRecorderContent(recorder).steps.push(step);
  return step;
}
