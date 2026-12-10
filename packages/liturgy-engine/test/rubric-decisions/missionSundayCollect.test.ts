// Point de décision missionSundayCollect (désaccord ; CR n. 111b, 444-446, 453 ; réglage courant
// sub-unica, provisoire). Consultée chaque dimanche des Missions (18 au 24 octobre). Option do : si le 20
// est un dimanche, Commune/Propaganda à la place du sanctoral (T17), et la mémoire à part ; option
// sub-unica : le sanctoral du jour reste (sa mémoire tombe sous n. 111b, lot P10), l'oraison est jointe
// sous une seule conclusion (lot P11).
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';
import { rankHeaders } from '../support/calendar-data.ts';

const INPUT = {
  fixedEntries: [
    { monthDay: '10-20', file: 'Sancti/10-20' },
    { monthDay: '10-18', file: 'Sancti/10-18' },
  ],
  headers: [
    ...rankHeaders('Commune/Propaganda', 'Titulus;;Feria;;1', ['missa']),
    ...rankHeaders('Sancti/10-20', 'Titulus;;Duplex;;3'),
    ...rankHeaders('Sancti/10-18', 'Titulus;;Duplex II classis;;5'),
  ],
};
const SUB_UNICA = { overrides: { missionSundayCollect: 'sub-unica' } } as const;

describe('missionSundayCollect', () => {
  it('option do, 2024-10-20 : Commune/Propaganda à la messe, rien à l’office', () => {
    const missa = computeCalendarDay('2024-10-20', INPUT, { domain: 'missa' });
    expect(missa.candidates.sanctoral).toMatchObject({
      file: 'Sancti/../Commune/Propaganda',
      isFromTransfer: true,
    });
    expect(missa.candidates.sanctoral.office?.file).toBe('Commune/Propaganda');
    expect(missa.candidates.transfer.missionSunday?.collect).toBe('commemoration');
    expect(computeCalendarDay('2024-10-20', INPUT).candidates.sanctoral.office).toBeNull();
    expect(describeDecision(missa, 'missionSundayCollect')).toEqual([
      {
        option: 'do',
        outcomes: {
          do: '../Commune/Propaganda ; oraison de la Propagation : commemoration',
          'sub-unica': 'sanctoral du jour ; oraison de la Propagation : sub-unica',
        },
        optionsDisagree: true,
      },
    ]);
  });

  it('option sub-unica, 2024-10-20 : le sanctoral du 20 reste', () => {
    const day = computeCalendarDay('2024-10-20', INPUT, { domain: 'missa', ...SUB_UNICA });
    expect(day.candidates.sanctoral).toMatchObject({ file: 'Sancti/10-20', isFromTransfer: false });
    expect(day.candidates.transfer.missionSunday?.collect).toBe('sub-unica');
    expect(day.steps.map((step) => step.ruleId)).not.toContain('transfer.t17-mission-sunday');
    expect(computeCalendarDay('2024-10-20', INPUT, { policy: 'current' }).decisions[0]?.option).toBe(
      'sub-unica',
    );
  });

  it('autre dimanche des Missions (2026-10-18) : même sanctoral, oraison selon l’option', () => {
    const fidelity = computeCalendarDay('2026-10-18', INPUT);
    const settings = computeCalendarDay('2026-10-18', INPUT, SUB_UNICA);
    expect(fidelity.candidates.sanctoral.file).toBe('Sancti/10-18');
    expect(settings.candidates.sanctoral.file).toBe('Sancti/10-18');
    expect(fidelity.candidates.transfer.missionSunday?.collect).toBe('commemoration');
    expect(settings.candidates.transfer.missionSunday?.collect).toBe('sub-unica');
    expect(describeDecision(fidelity, 'missionSundayCollect')[0]?.optionsDisagree).toBe(true);
  });

  it('20 octobre en semaine : pas un dimanche des Missions', () => {
    const day = computeCalendarDay('2026-10-20', INPUT);
    expect(day.candidates.transfer.missionSunday).toBeNull();
    expect(day.decisions).toEqual([]);
  });
});
