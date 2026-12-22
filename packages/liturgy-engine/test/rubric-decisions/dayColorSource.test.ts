// Point de décision dayColorSource (lecture provisoire `office-and-mass` ; CR n. 88, 119b, 122, 126, 128b,
// 130a, 130c, 132a) : consulté seulement quand ses options diffèrent pour cet office ou cette messe.
// Option do : la couleur que DO tire du titre, sans parties ; office-and-mass : lecture littérale, avec
// les parties. Champ (relecture de P14) : office des Rogations ; parties de la messe des Rameaux, du
// Vendredi saint et de la vigile pascale. 108 jours en 2020-2050. Dates de 2026 : Pâques le 5 avril.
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

/** Parties d'une messe : partie et couleur. */
function describeMassParts(day: TestColorDay) {
  return day.mass.plan.masses[0]?.color?.parts.map((item) => [item.part, item.color]);
}

describe('dayColorSource : office des Rogations', () => {
  it.each([
    ['Tempora/Pasc5-1', '2026-05-11'],
    ['Tempora/Pasc5-2', '2026-05-12'],
  ])('%s (%s) : do violet, office-and-mass blanc (n. 119b) ; messe violette sans décision', (file, date) => {
    const fidelity = temporalDay(file, date, 'divinum-officium');
    expect(describeColors(fidelity)).toEqual(['violet', 'violet']);
    expect(fidelity.office.color).toMatchObject({ ruleId: 'color.divinum-officium-title', parts: [] });
    expect(describeTraces(fidelity)).toEqual({ office: [['do', true]], mass: [] });
    const current = temporalDay(file, date, 'current');
    expect(describeColors(current)).toEqual(['white', 'violet']);
    expect(current.office.color?.ruleId).toBe('color.paschaltide');
    expect(describeTraces(current)).toEqual({ office: [['office-and-mass', true]], mass: [] });
  });
});

describe('dayColorSource : parties de la messe', () => {
  it('Rameaux : violet sous les deux options ; parties et règle sous office-and-mass (n. 126, 128b)', () => {
    const fidelity = temporalDay('Tempora/Quad6-0', '2026-03-29', 'divinum-officium');
    expect(describeColors(fidelity)).toEqual(['violet', 'violet']);
    expect(describeTraces(fidelity)).toEqual({ office: [], mass: [['do', true]] });
    expect(describeMassParts(fidelity)).toEqual([]);
    expect(fidelity.mass.plan.masses[0]?.color?.ruleId).toBe('color.divinum-officium-title');
    const current = temporalDay('Tempora/Quad6-0', '2026-03-29', 'current');
    expect(current.mass.plan.masses[0]?.color).toMatchObject({
      color: 'violet',
      ruleId: 'color.palm-sunday',
    });
    expect(describeMassParts(current)).toEqual([
      ['blessing-and-procession', 'red'],
      ['mass', 'violet'],
    ]);
  });

  it('Vendredi saint : noir ; parties sous office-and-mass, communion violette (n. 132a, 130c)', () => {
    const fidelity = temporalDay('Tempora/Quad6-5', '2026-04-03', 'divinum-officium');
    expect(fidelity.mass.plan.masses[0]?.color).toMatchObject({
      color: 'black',
      ruleId: 'color.divinum-officium-title',
      parts: [],
    });
    const current = temporalDay('Tempora/Quad6-5', '2026-04-03', 'current');
    expect(current.mass.plan.masses[0]?.color).toMatchObject({ color: 'black', ruleId: 'color.good-friday' });
    expect(describeMassParts(current)).toEqual([
      ['liturgical-action', 'black'],
      ['communion', 'violet'],
    ]);
    expect(describeTraces(current).mass).toEqual([['office-and-mass', true]]);
  });

  it('vigile pascale : quatre parties sous office-and-mass (n. 119b, 122, 128b), aucune sous do', () => {
    const fidelity = temporalDay('Tempora/Quad6-6', '2026-04-04', 'divinum-officium');
    expect(describeTraces(fidelity)).toEqual({ office: [], mass: [['do', true]] });
    expect(describeMassParts(fidelity)).toEqual([]);
    const current = temporalDay('Tempora/Quad6-6', '2026-04-04', 'current');
    // Règle citée : la même sous les deux options (couleur principale : easterVigilMassColor, à do).
    for (const day of [fidelity, current]) {
      expect(day.mass.plan.masses[0]?.color?.ruleId).toBe('color.divinum-officium-title');
    }
    expect(describeMassParts(current)).toEqual([
      ['rites-before-mass', 'violet'],
      ['exsultet', 'white'],
      ['baptismal-promises', 'white'],
      ['mass', 'white'],
    ]);
    expect(describeColorDecision(current, 'dayColorSource').mass[0]?.outcomes).toEqual({
      do: 'sans parties',
      'office-and-mass':
        'rites avant la messe, hors Exsultet et promesses : violet ; Exsultet : blanc ; promesses du baptême : blanc ; messe : blanc',
    });
  });
});

describe('dayColorSource : hors de son champ', () => {
  it('offices des Jeudi, Vendredi et Samedi saints, des Rameaux, de la vigile de la Pentecôte : non consultée', () => {
    for (const [file, date] of [
      ['Tempora/Quad6-4', '2026-04-02'],
      ['Tempora/Quad6-5', '2026-04-03'],
      ['Tempora/Quad6-6', '2026-04-04'],
      ['Tempora/Quad6-0', '2026-03-29'],
      ['Tempora/Pasc6-6', '2026-05-23'],
    ] as const) {
      expect(describeTraces(temporalDay(file, date, 'current')).office, file).toEqual([]);
    }
  });

  it('messes du Jeudi saint, des Rogations, de la vigile de la Pentecôte : sans décision', () => {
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
