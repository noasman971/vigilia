// Point de décision credoSecondClassFeasts (lecture provisoire `listed-feasts-only` ; CR n. 475, 476b) :
// Credo aux fêtes de IIe classe du sanctoral. Option do : selon la règle de DO (`Credo`). Option écrite :
// seulement aux fêtes listées (du Seigneur, marque `Festum Domini` de la messe ou de l'office ; de la
// Vierge ; apôtres et évangélistes ; 22 février ; 11 juin), le dimanche et dans les octaves de Noël, de
// Pâques et de la Pentecôte. Identification des fêtes listées : lecture mécanique, supposée.
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';

const feast = (monthDay: string, title: string, rule = 'Gloria\nCredo', suffix = '') => ({
  headers: [...officeHeaders(`Sancti/${monthDay}`, `${title};;Duplex II classis;;5${suffix}`, rule)],
  fixedEntries: [{ monthDay, file: `Sancti/${monthDay}` }],
});

const DISAGREE = { do: 'Credo', 'listed-feasts-only': 'sans Credo' };
const AGREE = { do: 'Credo', 'listed-feasts-only': 'Credo' };

describe('credoSecondClassFeasts', () => {
  it('fête non listée, en semaine : Credo sous do, omis sous la lecture écrite', () => {
    const input = feast('08-10', 'S. Martyris ficti');
    const planned = planTestMass('2026-08-10', input);
    expect(readFirstMass(planned).credo).toBe(true);
    expect(describeMassDecision(planned, 'credoSecondClassFeasts')).toEqual([
      { option: 'do', outcomes: DISAGREE, optionsDisagree: true },
    ]);
    expect(readFirstMass(planTestMass('2026-08-10', input, { policy: 'current' })).credo).toBe(false);
  });

  it.each([
    ['apôtre (titre)', '2026-08-10', feast('08-10', 'S. Ficti Apostoli')],
    ['évangéliste (titre)', '2026-08-10', feast('08-10', 'S. Ficti Evangelistæ')],
    [
      'Vierge (titre « Mariæ … Virginis »)',
      '2026-08-10',
      feast('08-10', 'Festum Beatæ Mariæ Virginis fictum'),
    ],
    ['Vierge (commun C11)', '2026-08-10', feast('08-10', 'Festum fictum', 'Gloria\nCredo', ';;ex C11')],
    [
      'fête du Seigneur (marque de la messe)',
      '2026-08-10',
      feast('08-10', 'Festum fictum', 'Credo\nFestum Domini'),
    ],
    ['Chaire de S. Pierre (22 février)', '2027-02-22', feast('02-22', 'Festum fictum')],
  ])('fête listée : %s, Credo sous les deux options', (_, date, input) => {
    const planned = planTestMass(date, input, { policy: 'current' });
    expect(readFirstMass(planned).credo).toBe(true);
    expect(describeMassDecision(planned, 'credoSecondClassFeasts')).toEqual([
      { option: 'listed-feasts-only', outcomes: AGREE, optionsDisagree: false },
    ]);
  });

  it('fête du Seigneur marquée à l’office seulement (Baptême du Seigneur) : listée', () => {
    const input = {
      headers: [
        ...officeHeaders('Sancti/01-13', 'Festum fictum;;Duplex II classis;;5', 'Festum Domini', ['horas']),
        ...officeHeaders('Sancti/01-13', 'Festum fictum;;Duplex II classis;;5', 'Gloria\nCredo', ['missa']),
      ],
      fixedEntries: [{ monthDay: '01-13', file: 'Sancti/01-13' }],
    };
    const planned = planTestMass('2026-01-13', input, { policy: 'current' });
    expect(readFirstMass(planned).credo).toBe(true);
    expect(describeMassDecision(planned, 'credoSecondClassFeasts')).toEqual([
      { option: 'listed-feasts-only', outcomes: AGREE, optionsDisagree: false },
    ]);
  });

  it('octave de Noël (26 décembre, n. 475d) : Credo gardé', () => {
    const planned = planTestMass('2026-12-26', feast('12-26', 'S. Martyris ficti'), { policy: 'current' });
    expect(readFirstMass(planned).credo).toBe(true);
    expect(describeMassDecision(planned, 'credoSecondClassFeasts')).toEqual([
      { option: 'listed-feasts-only', outcomes: AGREE, optionsDisagree: false },
    ]);
  });

  it.each([
    ['dimanche (n. 475a)', '2026-08-09', feast('08-09', 'S. Martyris ficti')],
    ['octave de Pâques (semaine Pasc0, n. 475d)', '2026-04-08', feast('04-08', 'S. Martyris ficti')],
    ['octave de la Pentecôte (semaine Pasc7, n. 475d)', '2026-05-28', feast('05-28', 'S. Martyris ficti')],
    [
      '1er janvier, dernier jour de l’octave de Noël (n. 475d)',
      '2027-01-01',
      feast('01-01', 'S. Martyris ficti'),
    ],
  ])('fête non listée, %s : Credo gardé (relecture de P12)', (_, date, input) => {
    const planned = planTestMass(date, input, { policy: 'current' });
    expect(readFirstMass(planned).credo).toBe(true);
    expect(describeMassDecision(planned, 'credoSecondClassFeasts')).toEqual([
      { option: 'listed-feasts-only', outcomes: AGREE, optionsDisagree: false },
    ]);
  });

  it('fête de IIIe classe, ou vigile : non consultée', () => {
    const third = {
      headers: [...officeHeaders('Sancti/08-10', 'S. Martyris ficti;;Duplex;;3', 'Gloria\nCredo')],
      fixedEntries: [{ monthDay: '08-10', file: 'Sancti/08-10' }],
    };
    expect(describeMassDecision(planTestMass('2026-08-10', third), 'credoSecondClassFeasts')).toEqual([]);
    const vigil = feast('08-10', 'In Vigilia ficta');
    expect(describeMassDecision(planTestMass('2026-08-10', vigil), 'credoSecondClassFeasts')).toEqual([]);
  });
});
