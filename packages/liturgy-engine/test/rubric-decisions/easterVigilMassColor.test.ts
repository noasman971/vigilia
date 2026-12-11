// Point de décision easterVigilMassColor (lecture non explicite : réglage `do`, question ouverte ;
// CR n. 119b, 122, 128b), séparé de dayColorSource à la relecture de P14 : couleur principale de la messe
// de la vigile pascale. Option do : violet, couleur que DO tire du titre ; paschal-white : blanc, couleur
// de la messe (n. 119b). Les parties relèvent de dayColorSource ; l'étape porte cette décision-ci.
// 31 jours en 2020-2050. Samedi saint 2026 : 4 avril.
import { describe, expect, it } from 'vitest';
import type { EngineSettingsInput } from '../../src/settings.ts';
import { computeTestColorDay, describeColorDecision, describeColors } from '../support/color.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

/** Samedi saint 2026, seul gagnant. */
function holySaturday(settings: EngineSettingsInput) {
  const input = { headers: officeHeaders('Tempora/Quad6-6', ';;Feria privilegiata;;6.9') };
  return computeTestColorDay('2026-04-04', input, settings);
}

describe('easterVigilMassColor', () => {
  it('option do : messe violette ; office violet, non consulté', () => {
    const day = holySaturday({ policy: 'divinum-officium' });
    expect(describeColors(day)).toEqual(['violet', 'violet']);
    expect(day.mass.plan.masses[0]?.color).toMatchObject({
      ruleId: 'color.divinum-officium-title',
      parts: [],
    });
    expect(describeColorDecision(day, 'easterVigilMassColor')).toEqual({
      office: [],
      mass: [{ option: 'do', outcomes: { do: 'violet', 'paschal-white': 'blanc' }, optionsDisagree: true }],
    });
  });

  it('réglage courant (do, question ouverte) : violet, avec les parties de dayColorSource', () => {
    const day = holySaturday({ policy: 'current' });
    expect(describeColors(day)).toEqual(['violet', 'violet']);
    const color = day.mass.plan.masses[0]?.color;
    expect(color).toMatchObject({ color: 'violet', ruleId: 'color.divinum-officium-title' });
    expect(color?.parts).toHaveLength(4);
    const step = day.mass.plan.masses[0]?.explanation.steps.find((item) => item.ruleId.startsWith('color.'));
    expect(step?.decision?.decisionId).toBe('easterVigilMassColor');
  });

  it('option paschal-white : blanc (n. 119b), avec ou sans parties selon dayColorSource', () => {
    const withParts = holySaturday({
      policy: 'current',
      overrides: { easterVigilMassColor: 'paschal-white' },
    });
    expect(describeColors(withParts)).toEqual(['violet', 'white']);
    expect(withParts.mass.plan.masses[0]?.color).toMatchObject({ ruleId: 'color.easter-vigil' });
    expect(withParts.mass.plan.masses[0]?.color?.parts).toHaveLength(4);
    const alone = holySaturday({
      policy: 'divinum-officium',
      overrides: { easterVigilMassColor: 'paschal-white' },
    });
    expect(alone.mass.plan.masses[0]?.color).toMatchObject({ color: 'white', parts: [] });
  });
});
