// Carnet de l'explication (ADR 0008, section 3.6) : étapes, décisions appliquées, lien avec le catalogue.
import { describe, expect, it } from 'vitest';
import {
  createExplanationRecorder,
  describeStepDecisionProblem,
  findLastAppliedDecision,
  recordStep,
} from '../../src/explanation/explanation-step.ts';
import type { RuleCatalogueEntry } from '../../src/explanation/rule-catalogue.ts';
import { applyDecision } from '../../src/rubric-decisions/apply-decision.ts';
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
    expect(describeStepDecisionProblem('regula.ficta', ENTRY, null)).toBeNull();
    expect(describeStepDecisionProblem('regula.ficta', ENTRY, APPLIED)).toBeNull();
    expect(describeStepDecisionProblem('regula.ficta', { ...ENTRY, decisionIds: [] }, APPLIED)).toBe(
      'La règle regula.ficta ne déclare pas la décision massPrecedenceRanks (decisionIds du catalogue).',
    );
    const recorder = createExplanationRecorder();
    expect(() => recordStep(recorder, 'occurrence.saint-above-temporal', {}, APPLIED)).toThrow(
      /ne déclare pas la décision massPrecedenceRanks/u,
    );
    expect(recorder.steps).toEqual([]);
  });

  it('retrouve la dernière application d’une décision', () => {
    const context = {
      settings: { policy: 'current', overrides: {} } as const,
      recorder: createExplanationRecorder(),
    };
    expect(findLastAppliedDecision(context.recorder, 'massPrecedenceRanks')).toBeNull();
    applyDecision('massPrecedenceRanks', { do: () => 'a', 'office-ranks': () => 'b' }, context, String);
    applyDecision('massPrecedenceRanks', { do: () => 'c', 'office-ranks': () => 'c' }, context, String);
    expect(findLastAppliedDecision(context.recorder, 'massPrecedenceRanks')).toBe(
      context.recorder.decisions[1],
    );
    expect(findLastAppliedDecision(context.recorder, 'roseVestments')).toBeNull();
  });
});
