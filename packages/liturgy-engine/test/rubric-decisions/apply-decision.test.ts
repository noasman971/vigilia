// Point de décision (ADR 0008, section 7.3) : issue de chaque option, option des réglages, trace.
// Valeurs de remplissage (« Textus primus »…), aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import {
  createExplanationRecorder,
  listAppliedDecisions,
  listRecordedSteps,
} from '../../src/explanation/explanation-step.ts';
import { applyDecision, type DecisionContext } from '../../src/rubric-decisions/apply-decision.ts';
import type { EngineSettings } from '../../src/settings.ts';

function createContext(settings: EngineSettings = { policy: 'current', overrides: {} }): DecisionContext {
  return { settings, recorder: createExplanationRecorder() };
}

const describeValue = (value: string) => value;

describe('applyDecision', () => {
  it('rend l’issue de l’option des réglages et note la trace (current)', () => {
    const context = createContext();
    const value = applyDecision(
      'massPrecedenceRanks',
      { do: () => 'Textus primus', 'office-ranks': () => 'Textus secundus' },
      context,
      describeValue,
    );
    expect(value).toBe('Textus secundus');
    expect(listAppliedDecisions(context.recorder)).toEqual([
      {
        decisionId: 'massPrecedenceRanks',
        option: 'office-ranks',
        isDoOption: false,
        isOverride: false,
        outcomes: { do: 'Textus primus', 'office-ranks': 'Textus secundus' },
        optionsDisagree: true,
      },
    ]);
    expect(listRecordedSteps(context.recorder)).toEqual([]);
    const [applied] = listAppliedDecisions(context.recorder);
    expect(Object.isFrozen(applied)).toBe(true);
    expect(Object.isFrozen(applied?.outcomes)).toBe(true);
  });

  it('divinum-officium : option do', () => {
    const context = createContext({ policy: 'divinum-officium', overrides: {} });
    const value = applyDecision(
      'massPrecedenceRanks',
      { do: () => 'Textus primus', 'office-ranks': () => 'Textus secundus' },
      context,
      describeValue,
    );
    expect(value).toBe('Textus primus');
    expect(listAppliedDecisions(context.recorder)[0]).toMatchObject({
      option: 'do',
      isDoOption: true,
      optionsDisagree: true,
    });
  });

  it('issues décrites égales : les options ne divergent pas', () => {
    const context = createContext();
    applyDecision('massPrecedenceRanks', { do: () => 1, 'office-ranks': () => 1 }, context, String);
    expect(listAppliedDecisions(context.recorder)[0]?.optionsDisagree).toBe(false);
  });

  it('option imposée : elle passe avant la politique', () => {
    const context = createContext({ policy: 'current', overrides: { massPrecedenceRanks: 'do' } });
    const value = applyDecision(
      'massPrecedenceRanks',
      { do: () => 'Textus primus', 'office-ranks': () => 'Textus secundus' },
      context,
      describeValue,
    );
    expect(value).toBe('Textus primus');
    expect(listAppliedDecisions(context.recorder)[0]).toMatchObject({ option: 'do', isOverride: true });
  });

  it('entrée pending sous current : do ; confirmation à une option : jamais de divergence', () => {
    const context = createContext();
    const pending = applyDecision(
      'holyNameSundayJanuary5Commemoration',
      { do: () => 'nulla', commemorate: () => 'Sancti/99-01' },
      context,
      describeValue,
    );
    expect(pending).toBe('nulla');
    applyDecision('holyNamePlacement', { do: () => '01-02' }, context, describeValue);
    expect(listAppliedDecisions(context.recorder).map((decision) => decision.optionsDisagree)).toEqual([
      true,
      false,
    ]);
  });

  it('chaque issue est calculée une fois, dans l’ordre du registre', () => {
    const calls: string[] = [];
    applyDecision(
      'papalCoronationAnniversary',
      {
        configured: () => calls.push('configured'),
        do: () => calls.push('do'),
        'may-18-with-impediments': () => calls.push('may-18-with-impediments'),
      },
      createContext(),
      String,
    );
    expect(calls).toEqual(['do', 'may-18-with-impediments', 'configured']);
  });

  it('options qui ne sont pas celles du registre : refusées à la compilation', () => {
    // Le typecheck du dépôt couvre ces tests : si `DecisionOutcomes` était assoupli, la directive
    // deviendrait inutile et `npm run typecheck` échouerait (TS2578).
    const context = createContext();
    const missing = () =>
      // @ts-expect-error -- option « office-ranks » manquante.
      applyDecision('massPrecedenceRanks', { do: () => 'Textus primus' }, context, describeValue);
    const unknown = () =>
      applyDecision(
        'massPrecedenceRanks',
        // @ts-expect-error -- option « inventa » inconnue du registre.
        { do: () => 'Textus primus', 'office-ranks': () => 'Textus secundus', inventa: () => 'x' },
        context,
        describeValue,
      );
    expect(missing).toThrow(/options do reçues, do, office-ranks attendues/u);
    expect(unknown).toThrow(/options do, inventa, office-ranks reçues, do, office-ranks attendues/u);
    expect(listAppliedDecisions(context.recorder)).toEqual([]);
  });

  it('options qui ne sont pas celles du registre : erreur à l’exécution', () => {
    const outcomes = { do: () => 'Textus primus' } as unknown as Parameters<
      typeof applyDecision<'massPrecedenceRanks', string>
    >[1];
    expect(() => applyDecision('massPrecedenceRanks', outcomes, createContext(), describeValue)).toThrow(
      /options do reçues, do, office-ranks attendues/u,
    );
  });

  it('une issue qui note au carnet : erreur (chemin d’une option non prise)', () => {
    const context = createContext();
    const nested = () =>
      applyDecision('holyNamePlacement', { do: () => 'Textus primus' }, context, describeValue);
    expect(() =>
      applyDecision('massPrecedenceRanks', { do: nested, 'office-ranks': () => 'x' }, context, describeValue),
    ).toThrow(/l'issue de « do » a noté quelque chose au carnet/u);
  });
});
