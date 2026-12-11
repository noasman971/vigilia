/**
 * Écarts dus aux réglages, et jours où les options d'une décision divergent (ADR 0008, sections 7.5
 * et 8.7). Attribution et comptage, sans le registre (lot P02). Ce qui lit le registre des décisions
 * (états, catégorie de l'écart, décisions non mesurées, `disagreesOn`, décision inconnue) est dans
 * `decision-checks.ts` (lot P08).
 *
 * Un écart de la passe des réglages (`current`) qui n'existe pas, avec la même valeur de Vigilia, dans
 * la passe de fidélité (`divinum-officium`) vient des réglages. Il est attribué aux décisions dont
 * l'issue de l'option prise diffère, ce jour-là, de celle de `do` (traces `AppliedDecision`). Ce
 * critère, et non « option autre que `do` et options divergentes », vaut aussi pour une décision à
 * plus de deux options : une troisième option peut diverger alors que l'option prise rend l'issue de
 * `do` (seconde relecture de P08). Sans décision : écart inexpliqué, `--check` échoue. Rien n'est
 * caché ni classé à la main.
 */
import { areComparableValuesEqual, type UnitOutcome } from './compare-days.ts';
import type { AppliedDecisionTrace } from './vigilia-side.ts';

/** Option de Divinum Officium, présente dans chaque décision (ADR 0008, section 7.1). */
export const DIVINUM_OFFICIUM_OPTION = 'do';

/** Nombres d'une décision, au format de `decisionDisagreements`. */
export type DecisionDisagreementCounts = {
  /** Jours où ses options divergent (`optionsDisagree`), sur la passe de fidélité (chemin de DO). */
  optionsDisagreeDays: number;
  /** Écarts avec Divinum Officium (unités) attribués à elle sous `current`. */
  attributedDifferences: number;
};

/** Un écart de la passe des réglages et les décisions auxquelles il est attribué (vide : inexpliqué). */
export type AttributedDifference = { outcome: UnitOutcome; decisionIds: string[] };

/**
 * Vrai si l'issue de l'option prise diffère de celle de `do`. Une trace sans l'une des deux issues
 * n'explique rien (elle est refusée par `--check`, `decision-checks.ts`).
 * @param trace Trace d'un point de décision.
 */
export function isTakenOutcomeDifferentFromDo(trace: AppliedDecisionTrace): boolean {
  const taken = trace.outcomes[trace.option];
  const reference = trace.outcomes[DIVINUM_OFFICIUM_OPTION];
  return taken !== undefined && reference !== undefined && taken !== reference;
}

/**
 * Décisions qui expliquent un écart dû aux réglages, d'après les traces du jour : celles dont l'issue
 * de l'option prise diffère de celle de `do`.
 * @param traces Décisions consultées ce jour-là, sous `current`.
 */
export function listAttributableDecisions(traces: readonly AppliedDecisionTrace[]): string[] {
  const ids = traces.filter(isTakenOutcomeDifferentFromDo).map((trace) => trace.decisionId);
  return [...new Set(ids)].sort();
}

/**
 * Écarts de la passe des réglages qui ne sont pas dans la passe de fidélité, avec leurs décisions.
 * @param settingsDifferences Écarts de la passe des réglages.
 * @param fidelityDifferences Écarts de la passe de fidélité.
 * @param tracesByDate Traces des décisions de la passe des réglages, par date.
 */
export function attributeSettingsDifferences(
  settingsDifferences: readonly UnitOutcome[],
  fidelityDifferences: readonly UnitOutcome[],
  tracesByDate: ReadonlyMap<string, readonly AppliedDecisionTrace[]>,
): AttributedDifference[] {
  const fidelity = new Map(fidelityDifferences.map((outcome) => [outcome.unit, outcome]));
  return settingsDifferences
    .filter((outcome) => {
      const same = fidelity.get(outcome.unit);
      return same === undefined || !areComparableValuesEqual(same.vigiliaValue, outcome.vigiliaValue);
    })
    .map((outcome) => ({
      outcome,
      decisionIds: listAttributableDecisions(tracesByDate.get(outcome.unit.slice(0, 10)) ?? []),
    }));
}

/**
 * Nombres par décision : jours où ses options divergent (toutes les traces de la passe donnée ; la
 * comparaison donne celle de fidélité) et écarts attribués. Vide tant que le moteur ne consulte aucune
 * décision.
 * @param tracesByDate Traces d'une passe, par date (passe de fidélité dans la comparaison).
 * @param attributed Écarts attribués.
 */
export function countDecisionDisagreements(
  tracesByDate: ReadonlyMap<string, readonly AppliedDecisionTrace[]>,
  attributed: readonly AttributedDifference[],
): Record<string, DecisionDisagreementCounts> {
  const counts = new Map<string, DecisionDisagreementCounts>();
  const entry = (id: string) => {
    const value = counts.get(id) ?? { optionsDisagreeDays: 0, attributedDifferences: 0 };
    counts.set(id, value);
    return value;
  };
  for (const traces of tracesByDate.values()) {
    const ids = new Set(traces.filter((trace) => trace.optionsDisagree).map((trace) => trace.decisionId));
    for (const id of ids) entry(id).optionsDisagreeDays++;
  }
  for (const { decisionIds } of attributed) for (const id of decisionIds) entry(id).attributedDifferences++;
  return Object.fromEntries([...counts].sort(([left], [right]) => (left < right ? -1 : 1)));
}
