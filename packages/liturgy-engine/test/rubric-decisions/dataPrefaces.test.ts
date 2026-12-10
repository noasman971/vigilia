// Point de décision dataPrefaces (en attente ; réglage do ; CR n. 484-499) : préfaces que donne
// `Prefatio=` des données de DO (Sacramento, Baptista, Dedicatio ; Fête-Dieu, 24 juin, 9 et 18
// novembre). Option ignore-data-prefaces : la chaîne de DO continue sans elles.
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';

const feast = (rule: string) => ({
  headers: [...officeHeaders('Sancti/06-24', 'Festum fictum;;Duplex I classis;;6.5', rule)],
  fixedEntries: [{ monthDay: '06-24', file: 'Sancti/06-24' }],
});

describe('dataPrefaces', () => {
  it('préface Baptista : gardée sous do, commune sous ignore-data-prefaces', () => {
    const input = feast('Gloria\nCredo\nPrefatio=Baptista');
    const planned = planTestMass('2026-06-24', input);
    expect(readFirstMass(planned).preface).toBe('Baptista');
    expect(describeMassDecision(planned, 'dataPrefaces')).toEqual([
      {
        option: 'do',
        outcomes: { do: 'Baptista', 'ignore-data-prefaces': 'Communis' },
        optionsDisagree: true,
      },
    ]);
    const overrides = { dataPrefaces: 'ignore-data-prefaces' };
    expect(readFirstMass(planTestMass('2026-06-24', input, { overrides })).preface).toBe('Communis');
  });

  it('autre préface propre (Apostolis) : non consultée', () => {
    const planned = planTestMass('2026-06-24', feast('Gloria\nCredo\nPrefatio=Apostolis'));
    expect(readFirstMass(planned).preface).toBe('Apostolis');
    expect(describeMassDecision(planned, 'dataPrefaces')).toEqual([]);
  });
});
