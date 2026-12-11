// Point de décision sacredHeartColor (lecture non explicite : réglage `do`, question ouverte ; CR n. 120a,
// 124a) : Sacré-Cœur (Pent02-5) gagnant. Confirmation au lot P14 ; désaccord depuis la seconde relecture
// de P14 : DO ne marque « Festum Domini » que l'office (horas/Latin/Tempora/Pent02-5.txt, [Rule]), pas la
// messe. Option do : la marque de la [Rule] du domaine, donc fête du Seigneur (n. 120a) à l'office et
// couleur du titre de DO à la messe ; lords-feast : fête du Seigneur aux deux. Blanc sous les deux
// options ; seule la règle citée change. 31 jours en 2020-2050.
import { describe, expect, it } from 'vitest';
import type { EngineSettingsInput } from '../../src/settings.ts';
import { computeTestColorDay, describeColorDecision, describeColors } from '../support/color.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const RANK = ';;Duplex I classis;;6.5';

/** Sacré-Cœur le 12 juin 2026, marqué « Festum Domini » à l'office seul, comme dans la copie de DO. */
function sacredHeart(settings: EngineSettingsInput = {}) {
  const headers = [
    ...officeHeaders('Tempora/Pent02-5', RANK, 'Festum Domini', ['horas']),
    ...officeHeaders('Tempora/Pent02-5', RANK, 'Gloria', ['missa']),
  ];
  return computeTestColorDay('2026-06-12', { headers }, settings);
}

const MARKED = { do: 'fête du Seigneur', 'lords-feast': 'fête du Seigneur' };
const UNMARKED = { do: 'autre fête', 'lords-feast': 'fête du Seigneur' };

describe('sacredHeartColor', () => {
  it('option do : fête du Seigneur à l’office (marqué), couleur du titre de DO à la messe (non marquée)', () => {
    for (const policy of ['divinum-officium', 'current', 'written-rubrics'] as const) {
      const day = sacredHeart({ policy });
      expect(describeColors(day), policy).toEqual(['white', 'white']);
      expect(day.office.color?.ruleId, policy).toBe('color.lords-feast');
      expect(day.mass.plan.masses[0]?.color?.ruleId, policy).toBe('color.divinum-officium-title');
      expect(describeColorDecision(day, 'sacredHeartColor'), policy).toEqual({
        office: [{ option: 'do', outcomes: MARKED, optionsDisagree: false }],
        mass: [{ option: 'do', outcomes: UNMARKED, optionsDisagree: true }],
      });
    }
  });

  it('option lords-feast : fête du Seigneur (n. 120a) à l’office et à la messe ; blanc', () => {
    const day = sacredHeart({ overrides: { sacredHeartColor: 'lords-feast' } });
    expect(describeColors(day)).toEqual(['white', 'white']);
    expect(day.office.color?.ruleId).toBe('color.lords-feast');
    expect(day.mass.plan.masses[0]?.color?.ruleId).toBe('color.lords-feast');
    expect(describeColorDecision(day, 'sacredHeartColor').mass).toEqual([
      { option: 'lords-feast', outcomes: UNMARKED, optionsDisagree: true },
    ]);
  });

  it('Trinité et Fête-Dieu : non consultée (trinityAndCorpusChristiColor)', () => {
    for (const [file, date] of [
      ['Tempora/Pent01-0r', '2026-05-31'],
      ['Tempora/Pent01-4', '2026-06-04'],
    ] as const) {
      const day = computeTestColorDay(date, { headers: officeHeaders(file, RANK) });
      expect(describeColorDecision(day, 'sacredHeartColor'), file).toEqual({ office: [], mass: [] });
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
