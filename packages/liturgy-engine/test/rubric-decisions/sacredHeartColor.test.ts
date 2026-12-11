// Confirmation sacredHeartColor (CR n. 120a, 124a) : Sacré-Cœur (Pent02-5) gagnant, blanc à l'office et
// à la messe, comme DO. Une seule option : la trace ne diverge jamais. 31 jours en 2020-2050 (mesuré).
import { describe, expect, it } from 'vitest';
import { computeTestColorDay, describeColorDecision, describeColors } from '../support/color.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const SACRED_HEART = { headers: officeHeaders('Tempora/Pent02-5', ';;Duplex I classis;;6.5') };
const TRACE = { option: 'do', outcomes: { do: 'blanc' }, optionsDisagree: false };

describe('sacredHeartColor', () => {
  it('blanc, fête du Seigneur (n. 120a), sous les deux politiques', () => {
    for (const policy of ['divinum-officium', 'current'] as const) {
      const day = computeTestColorDay('2026-06-12', SACRED_HEART, { policy });
      expect(describeColors(day), policy).toEqual(['white', 'white']);
      expect(describeColorDecision(day, 'sacredHeartColor'), policy).toEqual({
        office: [TRACE],
        mass: [TRACE],
      });
      expect(day.office.explanation.steps.at(-1)?.ruleId).toBe('color.lords-feast');
    }
  });

  it('autre vendredi après la Pentecôte : vert, non consultée', () => {
    const day = computeTestColorDay('2026-06-19', {
      headers: officeHeaders('Tempora/Pent03-5', ';;Feria;;1'),
    });
    expect(describeColors(day)).toEqual(['green', 'green']);
    expect(describeColorDecision(day, 'sacredHeartColor')).toEqual({ office: [], mass: [] });
  });
});
