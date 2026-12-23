// Point de décision roseVestments (lecture provisoire `violet-or-rose` ; CR n. 131) : dimanches Gaudete
// (Adv3-0) et Lætare (Quad4-0) gagnants, à l'office et à la messe. Option do : rose, comme le deeppink
// de DO ; violet-or-rose : violet, rose permis. 62 jours en 2020-2050 (mesuré au lot P14).
import { describe, expect, it } from 'vitest';
import { computeTestColorDay, describeColorDecision, describeColors } from '../support/color.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const GAUDETE = { headers: officeHeaders('Tempora/Adv3-0', ';;Semiduplex Dominica I classis;;6') };
const OUTCOMES = { do: 'rose', 'violet-or-rose': 'violet ou rose' };

describe('roseVestments', () => {
  it('option do : rose à l’office et à la messe', () => {
    const day = computeTestColorDay('2026-12-13', GAUDETE);
    expect(describeColors(day)).toEqual(['rose', 'rose']);
    expect(describeColorDecision(day, 'roseVestments')).toEqual({
      office: [{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }],
      mass: [{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }],
    });
  });

  it('réglage courant (violet-or-rose) : violet, rose permis ; étape de la règle n. 131', () => {
    const day = computeTestColorDay('2026-12-13', GAUDETE, { policy: 'current' });
    expect(describeColors(day)).toEqual(['violet-or-rose', 'violet-or-rose']);
    expect(day.office.color).toMatchObject({ color: 'violet', permittedColor: 'rose' });
    const step = day.office.explanation.steps.at(-1);
    expect(step?.ruleId).toBe('color.rose-sundays');
    expect(step?.decision?.decisionId).toBe('roseVestments');
  });

  it('Lætare (Quad4-0) : même point de décision', () => {
    const laetare = { headers: officeHeaders('Tempora/Quad4-0', ';;Semiduplex Dominica I classis;;6') };
    expect(describeColors(computeTestColorDay('2026-03-15', laetare))).toEqual(['rose', 'rose']);
    expect(describeColors(computeTestColorDay('2026-03-15', laetare, { policy: 'current' }))).toEqual([
      'violet-or-rose',
      'violet-or-rose',
    ]);
  });

  it('autre gagnant ce dimanche, ou autre dimanche de l’Avent : non consultée', () => {
    const feast = {
      headers: [
        ...GAUDETE.headers,
        ...officeHeaders('Sancti/12-13', 'Festum fictum;;Duplex I classis;;6.5;;vide C4'),
      ],
      fixedEntries: [{ monthDay: '12-13', file: 'Sancti/12-13' }],
    };
    const day = computeTestColorDay('2026-12-13', feast);
    expect(day.office.office.precedence.winnerFile).toBe('Sancti/12-13');
    expect(describeColors(day)).toEqual(['white', 'white']);
    expect(describeColorDecision(day, 'roseVestments')).toEqual({ office: [], mass: [] });
    const second = { headers: officeHeaders('Tempora/Adv2-0', ';;Semiduplex Dominica I classis;;6') };
    const sunday = computeTestColorDay('2026-12-06', second);
    expect(describeColors(sunday)).toEqual(['violet', 'violet']);
    expect(describeColorDecision(sunday, 'roseVestments')).toEqual({ office: [], mass: [] });
  });
});
