// Carnet de l'explication (ADR 0008, section 3.6) : étapes, décisions appliquées, lien avec le catalogue.
import { describe, expect, it } from 'vitest';
import {
  createExplanationRecorder,
  describeStepDecisionProblem,
  findLastAppliedDecision,
  listAppliedDecisions,
  listRecordedSteps,
  recordStep,
  type ExplanationRecorder,
  type ExplanationStep,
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
  return { recorder: context.recorder, applied: listAppliedDecisions(context.recorder)[0]! };
}

describe('carnet de l’explication', () => {
  it('note une étape sans décision, paramètres copiés', () => {
    const recorder = createExplanationRecorder();
    const parameters = { temporal: 'Tempora/Fict1-0', rank: 6 };
    const step = recordStep(recorder, 'occurrence.saint-above-temporal', parameters);
    parameters.rank = 1;
    expect(listRecordedSteps(recorder)).toEqual([
      {
        ruleId: 'occurrence.saint-above-temporal',
        parameters: { temporal: 'Tempora/Fict1-0', rank: 6 },
        decision: null,
      },
    ]);
    expect(step).toBe(listRecordedSteps(recorder)[0]);
    expect(Object.isFrozen(step) && Object.isFrozen(step.parameters)).toBe(true);
    expect(recordStep(recorder, 'occurrence.temporal-not-outranked').parameters).toEqual({});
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
    expect(listRecordedSteps(recorder)).toEqual([]);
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
      listAppliedDecisions(context.recorder)[1],
    );
    expect(findLastAppliedDecision(context.recorder, 'roseVestments')).toBeNull();
  });

  it('index public : aucune fonction qui note une trace sans applyDecision', () => {
    expect(Object.keys(engine)).not.toContain('recordAppliedDecision');
    expect(Object.keys(engine)).not.toContain('describeStepDecisionProblem');
    expect(Object.keys(engine)).not.toContain('countRecordedEntries');
    expect(Object.keys(engine)).toEqual(
      expect.arrayContaining(['applyDecision', 'recordStep', 'listAppliedDecisions', 'listRecordedSteps']),
    );
  });
});

describe('carnet opaque : une trace ne vient que d’applyDecision', () => {
  it('un littéral n’est pas un carnet (contrôle à la compilation)', () => {
    // Le typecheck du dépôt couvre ce test : si la marque du carnet disparaissait, la directive
    // deviendrait inutile et `npm run typecheck` échouerait (TS2578).
    // @ts-expect-error -- pas de marque : un objet écrit à la main n'est pas un carnet.
    const literal: ExplanationRecorder = { steps: [], decisions: [APPLIED] };
    expect(() => findLastAppliedDecision(literal, 'massPrecedenceRanks')).toThrow(/Carnet inconnu/u);
  });

  it('copie par décomposition ou objet converti : refusés à l’exécution par chaque fonction', () => {
    const { recorder, applied } = applyOnce();
    const copy: ExplanationRecorder = { ...recorder };
    const converted = { decisions: [APPLIED] } as unknown as ExplanationRecorder;
    for (const forged of [copy, converted]) {
      expect(() => findLastAppliedDecision(forged, 'massPrecedenceRanks')).toThrow(/Carnet inconnu/u);
      expect(() => listAppliedDecisions(forged)).toThrow(/Carnet inconnu/u);
      expect(() => listRecordedSteps(forged)).toThrow(/Carnet inconnu/u);
      expect(() => recordStep(forged, 'occurrence.saint-above-temporal')).toThrow(/Carnet inconnu/u);
      const context = { settings: createContext().settings, recorder: forged };
      expect(() =>
        applyDecision('massPrecedenceRanks', { do: () => 'a', 'office-ranks': () => 'b' }, context, String),
      ).toThrow(/Carnet inconnu/u);
    }
    expect(listAppliedDecisions(recorder)).toEqual([applied]);
  });

  it('listes rendues en copie, traces gelées : l’appelant ne change pas le carnet', () => {
    const { recorder, applied } = applyOnce();
    const decisions = listAppliedDecisions(recorder) as AppliedDecision[];
    decisions.push(APPLIED);
    expect(listAppliedDecisions(recorder)).toEqual([applied]);
    const step = recordStep(recorder, 'occurrence.saint-above-temporal');
    (listRecordedSteps(recorder) as ExplanationStep[]).push({
      ...step,
      ruleId: 'occurrence.c3-vigil-on-sunday',
    });
    expect(listRecordedSteps(recorder)).toEqual([step]);
    expect(Object.isFrozen(applied)).toBe(true);
    expect(() => {
      (applied as { optionsDisagree: boolean }).optionsDisagree = false;
    }).toThrow(TypeError);
  });
});
