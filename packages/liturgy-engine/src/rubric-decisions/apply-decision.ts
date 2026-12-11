/**
 * Point de décision (ADR 0008, section 7.3) : la seule façon, pour le moteur, de répondre à une question
 * de rubriques. Il calcule l'issue de chaque option, garde celle des réglages, et note dans le carnet si
 * les options divergent ici (`AppliedDecision`). Le moteur ne tranche rien : il applique le réglage
 * courant du registre (ou l'option imposée), et l'explication montre l'autre issue.
 *
 * Chaque issue est une fonction sans effet (paresseuse et locale) : elle est appelée une fois, même
 * pour les options non retenues. Elle ne doit rien noter au carnet (ni étape, ni autre décision) :
 * sinon l'explication contiendrait le chemin d'une option non prise. `applyDecision` le vérifie.
 */
import type { EngineSettings } from '../settings.ts';
import {
  countRecordedEntries,
  recordAppliedDecision,
  type ExplanationRecorder,
} from '../explanation/explanation-step.ts';
import {
  getRubricDecision,
  listRubricDecisionOptions,
  type RubricDecisionId,
  type RubricDecisionOptionId,
} from './decision-register.ts';
import type { AppliedDecision, RubricDecision } from './decision-types.ts';
import { selectDecisionOption } from './policies.ts';

/** Ce qu'un point de décision lit du calcul en cours : réglages et carnet. */
export type DecisionContext = {
  readonly settings: EngineSettings;
  readonly recorder: ExplanationRecorder;
};

/** Issue de chaque option d'une décision : une fonction par option du registre, ni plus ni moins. */
export type DecisionOutcomes<Id extends RubricDecisionId, T> = {
  readonly [Option in RubricDecisionOptionId<Id>]: () => T;
};

function checkOutcomeOptions(decision: RubricDecision, outcomes: Readonly<Record<string, unknown>>): void {
  const expected = listRubricDecisionOptions(decision).sort();
  const received = Object.keys(outcomes).sort();
  if (expected.join('|') !== received.join('|')) {
    throw new Error(
      `Point de décision ${decision.id} : options ${received.join(', ')} reçues, ${expected.join(', ')} attendues.`,
    );
  }
}

/** Issue de chaque option, dans l'ordre du registre ; vérifie que rien n'est noté au carnet. */
function evaluateOutcomes<T>(
  decision: RubricDecision,
  outcomes: Readonly<Record<string, () => T>>,
  recorder: ExplanationRecorder,
): Map<string, T> {
  const values = new Map<string, T>();
  for (const option of listRubricDecisionOptions(decision)) {
    const before = countRecordedEntries(recorder);
    values.set(option, outcomes[option]!());
    if (countRecordedEntries(recorder) !== before) {
      throw new Error(
        `Point de décision ${decision.id} : l'issue de « ${option} » a noté quelque chose au carnet.`,
      );
    }
  }
  return values;
}

/**
 * Applique une décision du registre.
 * @param id Décision du registre.
 * @param outcomes Issue de chaque option (toutes les options du registre).
 * @param context Réglages et carnet du calcul.
 * @param describe Description courte d'une issue ; deux issues différentes doivent avoir deux
 *   descriptions différentes (c'est sur elles que se juge `optionsDisagree`).
 * @returns L'issue de l'option prise.
 * @throws Error si les options reçues ne sont pas celles du registre, ou si une issue note au carnet.
 */
export function applyDecision<Id extends RubricDecisionId, T>(
  id: Id,
  outcomes: DecisionOutcomes<Id, T>,
  context: DecisionContext,
  describe: (value: T) => string,
): T {
  const decision = getRubricDecision(id);
  const options = outcomes as Readonly<Record<string, () => T>>;
  checkOutcomeOptions(decision, options);
  const selected = selectDecisionOption(id, context.settings);
  const values = evaluateOutcomes(decision, options, context.recorder);
  const described = Object.fromEntries([...values].map(([option, value]) => [option, describe(value)]));
  // Trace gelée : celui qui la lit (explication, comparaison) ne peut pas la changer.
  const applied: AppliedDecision = Object.freeze({
    decisionId: id,
    option: selected.option,
    isDoOption: selected.option === decision.doOption,
    isOverride: selected.isOverride,
    outcomes: Object.freeze(described),
    optionsDisagree: new Set(Object.values(described)).size > 1,
  });
  recordAppliedDecision(context.recorder, applied);
  return values.get(selected.option)!;
}
