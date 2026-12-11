// Point de décision dayColorSource (lecture provisoire `office-and-mass` ; CR n. 88, 119b, 122, 123, 126,
// 128b, 130a, 130c, 132a) : consulté seulement quand ses options diffèrent pour cet office ou cette
// messe. Option do : la couleur que DO tire du titre, sans parties ; office-and-mass : lecture littérale,
// avec les parties. 170 jours en 2020-2050 (mesuré au lot P14). Dates de 2026 : Pâques le 5 avril.
import { describe, expect, it } from 'vitest';
import {
  computeTestColorDay,
  describeColorDecision,
  describeColors,
  type TestColorDay,
} from '../support/color.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

/** Un jour du temporal, seul gagnant. */
function temporalDay(file: string, date: string, policy: 'divinum-officium' | 'current') {
  return computeTestColorDay(date, { headers: officeHeaders(file, ';;Feria privilegiata;;6.9') }, { policy });
}

/** Options et désaccord des traces de l'office et de la messe. */
function describeTraces(day: TestColorDay) {
  const trace = describeColorDecision(day, 'dayColorSource');
  const short = (items: typeof trace.office) => items.map((item) => [item.option, item.optionsDisagree]);
  return { office: short(trace.office), mass: short(trace.mass) };
}

describe('dayColorSource : office', () => {
  it.each([
    ['Tempora/Pasc5-1', '2026-05-11', 'violet', 'white', 'violet'],
    ['Tempora/Pasc5-2', '2026-05-12', 'violet', 'white', 'violet'],
    ['Tempora/Quad6-4', '2026-04-02', 'white', 'violet', 'white'],
    ['Tempora/Quad6-5', '2026-04-03', 'black', 'violet', 'black'],
    ['Tempora/Pasc6-6', '2026-05-23', 'red', 'white', 'red'],
  ])('%s (%s) : do %s, office-and-mass %s ; messe %s', (file, date, officeDo, officeRubrics, mass) => {
    const fidelity = temporalDay(file, date, 'divinum-officium');
    expect(describeColors(fidelity)).toEqual([officeDo, mass]);
    expect(fidelity.office.color?.ruleId).toBe('color.divinum-officium-title');
    expect(fidelity.office.color?.parts).toEqual([]);
    expect(describeTraces(fidelity).office).toEqual([['do', true]]);
    const current = temporalDay(file, date, 'current');
    expect(describeColors(current)).toEqual([officeRubrics, mass]);
    expect(describeTraces(current).office).toEqual([['office-and-mass', true]]);
  });

  it('vigile de la Pentecôte sous office-and-mass : blanc avant la messe, rouge depuis (n. 119b, 123)', () => {
    const day = temporalDay('Tempora/Pasc6-6', '2026-05-23', 'current');
    expect(day.office.color).toMatchObject({ color: 'white', ruleId: 'color.pentecost-vigil-office' });
    expect(day.office.color?.parts.map((item) => [item.part, item.color])).toEqual([
      ['hours-before-mass', 'white'],
      ['hours-from-mass', 'red'],
    ]);
  });

  it('Samedi saint et Rameaux, office : violet sous les deux options, non consultée', () => {
    for (const [file, date] of [
      ['Tempora/Quad6-6', '2026-04-04'],
      ['Tempora/Quad6-0', '2026-03-29'],
    ] as const) {
      const day = temporalDay(file, date, 'current');
      expect(day.office.color?.color).toBe('violet');
      expect(describeTraces(day).office).toEqual([]);
    }
  });
});

describe('dayColorSource : messe', () => {
  it('Rameaux : violet sous les deux options ; parties sous office-and-mass (n. 126, 128b)', () => {
    const fidelity = temporalDay('Tempora/Quad6-0', '2026-03-29', 'divinum-officium');
    expect(describeColors(fidelity)).toEqual(['violet', 'violet']);
    expect(describeTraces(fidelity).mass).toEqual([['do', true]]);
    const current = temporalDay('Tempora/Quad6-0', '2026-03-29', 'current');
    expect(current.mass.plan.masses[0]?.color?.parts.map((item) => [item.part, item.color])).toEqual([
      ['blessing-and-procession', 'red'],
      ['mass', 'violet'],
    ]);
  });

  it('Vendredi saint : noir ; parties sous office-and-mass, communion violette (n. 132a, 130c)', () => {
    const current = temporalDay('Tempora/Quad6-5', '2026-04-03', 'current');
    expect(current.mass.plan.masses[0]?.color).toMatchObject({ color: 'black', ruleId: 'color.good-friday' });
    expect(current.mass.plan.masses[0]?.color?.parts.map((item) => [item.part, item.color])).toEqual([
      ['liturgical-action', 'black'],
      ['communion', 'violet'],
    ]);
  });

  it('Samedi saint : violet sous do ; blanc et quatre parties sous office-and-mass (n. 119b, 122, 128b)', () => {
    const fidelity = temporalDay('Tempora/Quad6-6', '2026-04-04', 'divinum-officium');
    expect(describeColors(fidelity)).toEqual(['violet', 'violet']);
    expect(describeTraces(fidelity)).toEqual({ office: [], mass: [['do', true]] });
    const current = temporalDay('Tempora/Quad6-6', '2026-04-04', 'current');
    expect(describeColors(current)).toEqual(['violet', 'white']);
    expect(current.mass.plan.masses[0]?.color?.parts.map((item) => [item.part, item.color])).toEqual([
      ['rites-before-mass', 'violet'],
      ['exsultet', 'white'],
      ['baptismal-promises', 'white'],
      ['mass', 'white'],
    ]);
  });

  it('Jeudi saint, Rogations, vigile de la Pentecôte : messe sans décision', () => {
    for (const [file, date] of [
      ['Tempora/Quad6-4', '2026-04-02'],
      ['Tempora/Pasc5-1', '2026-05-11'],
      ['Tempora/Pasc6-6', '2026-05-23'],
    ] as const) {
      expect(describeTraces(temporalDay(file, date, 'current')).mass, file).toEqual([]);
    }
  });

  it('jour ordinaire : non consultée', () => {
    const day = temporalDay('Tempora/Pent06-2', '2026-07-07', 'current');
    expect(describeColors(day)).toEqual(['green', 'green']);
    expect(describeTraces(day)).toEqual({ office: [], mass: [] });
  });
});
