// Côté Vigilia : adaptateur d'amorçage, appels limités aux familles actives, traces des décisions,
// attribution des écarts des réglages et rapport d'impact (squelettes du lot P02).
import { describe, expect, it } from 'vitest';
import type { KeyFamily } from '../../src/liturgy/comparable-day.ts';
import type { UnitOutcome } from '../../src/liturgy/compare-days.ts';
import {
  attributeSettingsDifferences,
  countDecisionDisagreements,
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
  type SideValues,
  type VigiliaSettings,
  type VigiliaSide,
} from '../../src/liturgy/vigilia-side.ts';

const CURRENT: VigiliaSettings = { policy: 'current', overrides: {} };

function createCountingSide(): { side: VigiliaSide; calls: string[] } {
  const calls: string[] = [];
  const side: VigiliaSide = {
    description: 'compteur',
    computeDay: () => {
      calls.push('computeDay');
      return {
        keys: { winner: 'Sancti/99-01' },
        appliedDecisions: [{ decisionId: 'ficta', option: 'do', optionsDisagree: true }],
      };
    },
    planMass: () => {
      calls.push('planMass');
      return [{ massNumber: 1, keys: { gloria: true }, appliedDecisions: [] }];
    },
    composeMass: () => {
      calls.push('composeMass');
      return { Introitus: 'Textus.  \n\n', Lectio: null };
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
    expect(propers.values.get('2030-01-01|missa:1|propers.Introitus')?.value).toBe('Textus.\n');
    expect(propers.values.get('2030-01-01|missa:1|propers.Lectio')?.value).toBeNull();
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
  it('ne retient que les décisions dont l’option n’est pas « do » et qui divergent ce jour-là', () => {
    expect(
      listAttributableDecisions([
        { decisionId: 'b', option: 'rubricae', optionsDisagree: true },
        { decisionId: 'a', option: 'rubricae', optionsDisagree: true },
        { decisionId: 'c', option: 'do', optionsDisagree: true },
        { decisionId: 'd', option: 'rubricae', optionsDisagree: false },
      ]),
    ).toEqual(['a', 'b']);
  });

  it('écarte un écart déjà dans la passe de fidélité avec la même valeur', () => {
    const traces = new Map([
      ['2030-01-02', [{ decisionId: 'a', option: 'rubricae', optionsDisagree: true }]],
    ]);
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
    expect(report).toMatchObject({ dayCount: 1, unitCountsByFamily: { 'missa.propers.Introitus': 1 } });
    expect(describeImpactFileName(report.variant)).toBe('impact-a.json');
  });
});
