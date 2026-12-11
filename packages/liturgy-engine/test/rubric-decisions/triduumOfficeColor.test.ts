// Point de décision triduumOfficeColor (lecture provisoire `violet` ; CR n. 122, 128b, 132a), séparé de
// dayColorSource à la relecture de P14 : office des Jeudi et Vendredi saints. Option do : blanc et noir,
// couleurs que DO tire du titre ; violet : n. 128b n'excepte que les messes du Jeudi saint et l'action
// liturgique du Vendredi saint. 62 jours en 2020-2050. Dates de 2026 : Pâques le 5 avril.
import { describe, expect, it } from 'vitest';
import { computeTestColorDay, describeColorDecision, describeColors } from '../support/color.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

/** Un jour du temporal, seul gagnant. */
function temporalDay(file: string, date: string, policy: 'divinum-officium' | 'current') {
  return computeTestColorDay(date, { headers: officeHeaders(file, ';;Feria privilegiata;;6.9') }, { policy });
}

describe('triduumOfficeColor', () => {
  it.each([
    ['Tempora/Quad6-4', '2026-04-02', 'white', 'blanc', 'white'],
    ['Tempora/Quad6-5', '2026-04-03', 'black', 'noir', 'black'],
  ])('%s (%s) : do %s, violet sous la lecture écrite ; messe %s', (file, date, officeDo, label, mass) => {
    const fidelity = temporalDay(file, date, 'divinum-officium');
    expect(describeColors(fidelity)).toEqual([officeDo, mass]);
    expect(fidelity.office.color).toMatchObject({ ruleId: 'color.divinum-officium-title', parts: [] });
    expect(describeColorDecision(fidelity, 'triduumOfficeColor')).toEqual({
      office: [{ option: 'do', outcomes: { do: label, violet: 'violet' }, optionsDisagree: true }],
      mass: [],
    });
    const current = temporalDay(file, date, 'current');
    expect(describeColors(current)).toEqual(['violet', mass]);
    expect(current.office.color).toMatchObject({ ruleId: 'color.septuagesima-and-lent', parts: [] });
    expect(current.office.explanation.steps.at(-1)?.decision?.decisionId).toBe('triduumOfficeColor');
  });

  it('Samedi saint et Rameaux, office : violet, non consultée', () => {
    for (const [file, date] of [
      ['Tempora/Quad6-6', '2026-04-04'],
      ['Tempora/Quad6-0', '2026-03-29'],
    ] as const) {
      const day = temporalDay(file, date, 'divinum-officium');
      expect(day.office.color?.color, file).toBe('violet');
      expect(describeColorDecision(day, 'triduumOfficeColor'), file).toEqual({ office: [], mass: [] });
    }
  });
});
