// Côté Vigilia : adaptateur d'amorçage, appels limités aux familles actives, traces des décisions,
// attribution des écarts des réglages et rapport d'impact (squelettes du lot P02).
import { describe, expect, it } from 'vitest';
import { applyDecision, createExplanationRecorder, listAppliedDecisions } from '@vigilia/liturgy-engine';
import type { KeyFamily } from '../../src/liturgy/comparable-day.ts';
import type { UnitOutcome } from '../../src/liturgy/compare-days.ts';
import {
  attributeSettingsDifferences,
  countDecisionDisagreements,
  isTakenOutcomeDifferentFromDo,
  listAttributableDecisions,
} from '../../src/liturgy/decision-disagreements.ts';
import {
  buildImpactReport,
  describeImpactFileName,
  listImpactEntries,
} from '../../src/liturgy/impact-report.ts';
import { computeTextFingerprint } from '../../src/liturgy/normalize-liturgy.ts';
import {
  collectVigiliaValues,
  createBootstrapVigiliaSide,
  type AppliedDecisionTrace,
  type SideValues,
  type VigiliaSettings,
  type VigiliaSide,
} from '../../src/liturgy/vigilia-side.ts';
import { createTrace } from './decision-fixtures.ts';

const CURRENT: VigiliaSettings = { policy: 'current', overrides: {} };

function createCountingSide(): { side: VigiliaSide; calls: string[] } {
  const calls: string[] = [];
  const side: VigiliaSide = {
    description: 'compteur',
    computeDay: () => {
      calls.push('computeDay');
      return {
        keys: { winner: 'Sancti/99-01' },
        appliedDecisions: [createTrace('ficta', 'do')],
      };
    },
    planMass: () => {
      calls.push('planMass');
      return [{ massNumber: 1, keys: { gloria: true }, appliedDecisions: [] }];
    },
    composeMass: () => {
      calls.push('composeMass');
      return {
        texts: { Introitus: 'Textus.  \n\n', Lectio: null },
        appliedDecisions: [createTrace('composita')],
      };
    },
    composeOrdinary: () => {
      calls.push('composeOrdinary');
      const texts = { script: '&ficta  \n\n', calls: new Map([['&ficta', 'Tex tus.']]), text: 'Tex\ntus.' };
      return { texts, appliedDecisions: [createTrace('ordinaria')] };
    },
  };
  return { side, calls };
}

describe('collectVigiliaValues', () => {
  it('l’adaptateur d’amorçage ne rend rien, et rien n’est appelé sans clé active', () => {
    const { side, calls } = createCountingSide();
    expect(collectVigiliaValues(side, '2030-01-01', CURRENT, new Set()).values.size).toBe(0);
    expect(calls).toEqual([]);
    const bootstrap = createBootstrapVigiliaSide();
    expect(bootstrap.computeDay('2030-01-01', CURRENT).keys).toEqual({});
    expect(bootstrap.planMass('2030-01-01', CURRENT)).toEqual([]);
  });

  it('n’appelle que ce que les familles actives demandent ; normalise les textes', () => {
    const { side, calls } = createCountingSide();
    const office = collectVigiliaValues(side, '2030-01-01', CURRENT, new Set<KeyFamily>(['horas.winner']));
    expect(calls).toEqual(['computeDay']);
    expect(office.appliedDecisions).toHaveLength(1);
    calls.length = 0;
    const propers = collectVigiliaValues(
      side,
      '2030-01-01',
      CURRENT,
      new Set<KeyFamily>(['missa.propers.Introitus', 'missa.propers.Lectio']),
    );
    expect(calls).toEqual(['planMass', 'composeMass']);
    // Décisions de la composition (relecture de P13, second tour) : jointes à celles du plan.
    expect(propers.appliedDecisions.map((trace) => trace.decisionId)).toEqual(['composita']);
    expect(propers.values.get('2030-01-01|missa:1|propers.Introitus')?.value).toBe('Textus.\n');
    expect(propers.values.get('2030-01-01|missa:1|propers.Lectio')?.value).toBeNull();
  });

  it('ordinaire : composeOrdinary seul, même normalisation que pour Divinum Officium', () => {
    const { side, calls } = createCountingSide();
    const active = new Set<KeyFamily>([
      'missa.ordinary.script',
      'missa.ordinary.calls',
      'missa.ordinary.text',
    ]);
    const { values, appliedDecisions } = collectVigiliaValues(side, '2030-01-01', CURRENT, active);
    expect(calls).toEqual(['planMass', 'composeOrdinary']);
    expect(appliedDecisions.map((trace) => trace.decisionId)).toEqual(['ordinaria']);
    expect([...values].map(([unit, { value }]) => [unit, value])).toEqual([
      ['2030-01-01|missa:1|ordinary.script', '&ficta'],
      ['2030-01-01|missa:1|ordinary.calls', '&ficta Tex tus.'],
      ['2030-01-01|missa:1|ordinary.text', 'Tex tus.'],
    ]);
  });

  it('refuse une clé active non calculée', () => {
    const { side } = createCountingSide();
    expect(() =>
      collectVigiliaValues(side, '2030-01-01', CURRENT, new Set<KeyFamily>(['missa.credo'])),
    ).toThrow(/clé active non calculée \(2030-01-01\|missa:1\|credo\)/u);
  });
});

function createOutcome(unit: string, vigiliaValue: string): UnitOutcome {
  return { unit, family: 'horas.winner', status: 'different', referenceValue: 'Sancti/99-01', vigiliaValue };
}

describe('attribution aux décisions', () => {
  it('ne retient que les décisions dont l’issue prise diffère de celle de « do » ce jour-là', () => {
    expect(
      listAttributableDecisions([
        createTrace('b'),
        createTrace('a'),
        createTrace('a'),
        createTrace('c', 'do'),
        createTrace('d', 'rubricae', false),
      ]),
    ).toEqual(['a', 'b']);
  });

  it('décision à trois options : une troisième option qui diverge n’attribue pas l’écart', () => {
    // Comme papalCoronationAnniversary un 19 mai de disagreesOn : l'option prise rend l'issue de do.
    const outcomes = { do: 'nulla', alia: 'Oratio', configurata: 'nulla' };
    const sameAsDo: AppliedDecisionTrace = {
      decisionId: 'tres',
      option: 'configurata',
      outcomes,
      optionsDisagree: true,
    };
    const otherThanDo: AppliedDecisionTrace = { ...sameAsDo, option: 'alia' };
    expect(isTakenOutcomeDifferentFromDo(sameAsDo)).toBe(false);
    expect(isTakenOutcomeDifferentFromDo(otherThanDo)).toBe(true);
    expect(listAttributableDecisions([sameAsDo])).toEqual([]);
    expect(listAttributableDecisions([otherThanDo])).toEqual(['tres']);
    const outcome = createOutcome('2030-05-19|horas|winner', 'X/1');
    const attributed = attributeSettingsDifferences([outcome], [], new Map([['2030-05-19', [sameAsDo]]]));
    expect(attributed).toEqual([{ outcome, decisionIds: [] }]);
  });

  it('la trace du moteur (AppliedDecision) se passe telle quelle à la comparaison', () => {
    const recorder = createExplanationRecorder();
    const settings = { policy: 'current', overrides: {} } as const;
    const outcomes = { do: () => 'Textus primus', 'office-ranks': () => 'Textus secundus' };
    applyDecision('massPrecedenceRanks', outcomes, { settings, recorder }, String);
    const traces: readonly AppliedDecisionTrace[] = listAppliedDecisions(recorder);
    expect(listAttributableDecisions(traces)).toEqual(['massPrecedenceRanks']);
  });

  it('trace sans l’issue de l’option prise ou de « do » : n’explique rien', () => {
    const partial = { ...createTrace('a'), outcomes: { rubricae: 'Textus secundus' } };
    expect(isTakenOutcomeDifferentFromDo(partial)).toBe(false);
    expect(isTakenOutcomeDifferentFromDo({ ...createTrace('a'), outcomes: { do: 'Textus primus' } })).toBe(
      false,
    );
  });

  it('écarte un écart déjà dans la passe de fidélité avec la même valeur', () => {
    const traces = new Map([['2030-01-02', [createTrace('a')]]]);
    const attributed = attributeSettingsDifferences(
      [createOutcome('2030-01-01|horas|winner', 'X/1'), createOutcome('2030-01-02|horas|winner', 'X/2')],
      [createOutcome('2030-01-01|horas|winner', 'X/1')],
      traces,
    );
    expect(attributed).toEqual([
      { outcome: createOutcome('2030-01-02|horas|winner', 'X/2'), decisionIds: ['a'] },
    ]);
    expect(countDecisionDisagreements(traces, attributed)).toEqual({
      a: { optionsDisagreeDays: 1, attributedDifferences: 1 },
    });
  });
});

describe('rapport d’impact', () => {
  it('liste les unités changées, textes par empreinte', () => {
    const current: SideValues = new Map([
      ['2030-01-01|horas|winner', { family: 'horas.winner', value: 'X/1' }],
      ['2030-01-01|missa:1|propers.Introitus', { family: 'missa.propers.Introitus', value: 'Textus.\n' }],
    ]);
    const variant: SideValues = new Map([
      ['2030-01-01|horas|winner', { family: 'horas.winner', value: 'X/1' }],
      ['2030-01-01|missa:1|propers.Introitus', { family: 'missa.propers.Introitus', value: 'Alter.\n' }],
    ]);
    const entries = listImpactEntries(current, variant);
    expect(entries).toEqual([
      {
        unit: '2030-01-01|missa:1|propers.Introitus',
        currentValue: computeTextFingerprint('Textus.\n'),
        variantValue: computeTextFingerprint('Alter.\n'),
      },
    ]);
    const report = buildImpactReport({ kind: 'decision', decisionId: 'a', option: 'do' }, entries);
    expect(report).toMatchObject({
      schema: 2,
      dayCount: 1,
      dates: ['2030-01-01'],
      unitCountsByFamily: { 'missa.propers.Introitus': 1 },
    });
    expect(describeImpactFileName(report.variant)).toBe('impact-a-do.json');
    expect(describeImpactFileName({ kind: 'policy', policy: 'written-rubrics' })).toBe(
      'impact-policy-written-rubrics.json',
    );
  });
});
