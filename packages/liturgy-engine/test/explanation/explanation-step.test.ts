// Carnet de l'explication (ADR 0008, section 3.6) : étapes, décisions appliquées, lien avec le catalogue.
import { describe, expect, it } from 'vitest';
import {
  createExplanationRecorder,
  describeStepDecisionProblem,
  findLastAppliedDecision,
  recordStep,
  type ExplanationRecorder,
} from '../../src/explanation/explanation-step.ts';
import type { RuleCatalogueEntry } from '../../src/explanation/rule-catalogue.ts';
import * as engine from '../../src/index.ts';
import { applyDecision, type DecisionContext } from '../../src/rubric-decisions/apply-decision.ts';
import type { AppliedDecision } from '../../src/rubric-decisions/decision-types.ts';

const APPLIED: AppliedDecision = {
  decisionId: 'massPrecedenceRanks',
  option: 'office-ranks',
  isDoOption: false,
  isOverride: false,
  outcomes: { do: 'Textus primus', 'office-ranks': 'Textus secundus' },
  optionsDisagree: true,
};

const ENTRY: RuleCatalogueEntry = {
  summary: 'Règle de remplissage.',
  citations: [{ source: 'CR', number: '91' }],
  doSource: [{ file: 'hc', lines: 'l. 1' }],
  isDoOnly: false,
  decisionIds: ['massPrecedenceRanks'],
};

function createContext(): DecisionContext {
  return { settings: { policy: 'current', overrides: {} }, recorder: createExplanationRecorder() };
}

/** Carnet où `massPrecedenceRanks` a été appliquée une fois ; rend la trace notée. */
function applyOnce(): { recorder: ExplanationRecorder; applied: AppliedDecision } {
  const context = createContext();
  applyDecision('massPrecedenceRanks', { do: () => 'a', 'office-ranks': () => 'b' }, context, String);
  return { recorder: context.recorder, applied: context.recorder.decisions[0]! };
}

describe('carnet de l’explication', () => {
  it('note une étape sans décision, paramètres copiés', () => {
    const recorder = createExplanationRecorder();
    const parameters = { temporal: 'Tempora/Fict1-0', rank: 6 };
    const step = recordStep(recorder, 'occurrence.saint-above-temporal', parameters);
    parameters.rank = 1;
    expect(recorder.steps).toEqual([
      {
        ruleId: 'occurrence.saint-above-temporal',
        parameters: { temporal: 'Tempora/Fict1-0', rank: 6 },
        decision: null,
      },
    ]);
    expect(step).toBe(recorder.steps[0]);
    expect(recordStep(recorder, 'occurrence.temporal-on-tie').parameters).toEqual({});
  });

  it('une étape ne porte que les décisions que sa règle déclare', () => {
    const { recorder, applied } = applyOnce();
    expect(describeStepDecisionProblem(recorder, 'regula.ficta', ENTRY, null)).toBeNull();
    expect(
      describeStepDecisionProblem(recorder, 'regula.ficta', { ...ENTRY, decisionIds: [] }, applied),
    ).toBe(
      'La règle regula.ficta ne déclare pas la décision massPrecedenceRanks (decisionIds du catalogue).',
    );
    expect(() => recordStep(recorder, 'occurrence.saint-above-temporal', {}, applied)).toThrow(
      /ne déclare pas la décision massPrecedenceRanks/u,
    );
    expect(recorder.steps).toEqual([]);
  });

  it('une décision déclarée et appliquée dans ce calcul : étape valable', () => {
    const { recorder, applied } = applyOnce();
    expect(describeStepDecisionProblem(recorder, 'regula.ficta', ENTRY, applied)).toBeNull();
  });

  it('une décision déclarée mais pas appliquée dans ce calcul : refusée', () => {
    const { recorder, applied } = applyOnce();
    const expected = 'Décision massPrecedenceRanks non appliquée dans ce calcul (applyDecision).';
    // Une trace d'un autre calcul, ou une copie de la trace notée : pas la trace de ce carnet.
    expect(describeStepDecisionProblem(createExplanationRecorder(), 'regula.ficta', ENTRY, applied)).toBe(
      expected,
    );
    expect(describeStepDecisionProblem(recorder, 'regula.ficta', ENTRY, { ...applied })).toBe(expected);
    expect(describeStepDecisionProblem(recorder, 'regula.ficta', ENTRY, APPLIED)).toBe(expected);
  });

  it('retrouve la dernière application d’une décision', () => {
    const context = createContext();
    expect(findLastAppliedDecision(context.recorder, 'massPrecedenceRanks')).toBeNull();
    applyDecision('massPrecedenceRanks', { do: () => 'a', 'office-ranks': () => 'b' }, context, String);
    applyDecision('massPrecedenceRanks', { do: () => 'c', 'office-ranks': () => 'c' }, context, String);
    expect(findLastAppliedDecision(context.recorder, 'massPrecedenceRanks')).toBe(
      context.recorder.decisions[1],
    );
    expect(findLastAppliedDecision(context.recorder, 'roseVestments')).toBeNull();
  });

  it('index public : aucune fonction qui note une trace sans applyDecision', () => {
    expect(Object.keys(engine)).not.toContain('recordAppliedDecision');
    expect(Object.keys(engine)).not.toContain('describeStepDecisionProblem');
    expect(Object.keys(engine)).toEqual(expect.arrayContaining(['applyDecision', 'recordStep']));
  });

  it('listes du carnet en lecture seule pour l’appelant (contrôle à la compilation)', () => {
    const recorder = createExplanationRecorder();
    // @ts-expect-error -- liste en lecture seule : une trace ne vient que d'applyDecision.
    expect(() => recorder.decisions.push(APPLIED)).not.toThrow();
    expect(recorder.decisions).toEqual([APPLIED]);
  });
});
