// Point de décision holyNamePlacement (confirmation ; T1, CR n. 17a) : le Saint Nom au dimanche du 2 au
// 5 janvier, sinon le 2. Une seule option, celle de DO : l'issue est figée, sous toute politique.
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';
import { rankHeaders } from '../support/calendar-data.ts';

const INPUT = { headers: rankHeaders('Tempora/Nat2-0', 'Titulus;;Duplex II classis;;5') };

describe('holyNamePlacement', () => {
  it('2026 : dimanche 4 janvier, fichier du temporal Nat2-0', () => {
    const day = computeCalendarDay('2026-01-04', INPUT);
    expect(day.candidates.temporal).toMatchObject({ file: 'Tempora/Nat2-0', isTransferredIn: true });
    expect(describeDecision(day, 'holyNamePlacement')).toEqual([
      { option: 'do', outcomes: { do: '01-04=Tempora/Nat2-0' }, optionsDisagree: false },
    ]);
    expect(day.steps.map((step) => step.ruleId)).toContain('transfer.t1-holy-name');
  });

  it('2023 : pas de dimanche du 2 au 5 janvier, le 2', () => {
    const day = computeCalendarDay('2023-01-02', INPUT);
    expect(day.candidates.temporal).toMatchObject({ file: 'Tempora/Nat2-0', isTransferredIn: true });
    expect(describeDecision(day, 'holyNamePlacement')).toEqual([
      { option: 'do', outcomes: { do: '01-02=Tempora/Nat2-0' }, optionsDisagree: false },
    ]);
  });

  it('2026 : le 2 janvier n’a pas de ligne (Saint Nom le 4), décision non consultée', () => {
    expect(describeDecision(computeCalendarDay('2026-01-02', INPUT), 'holyNamePlacement')).toEqual([]);
  });

  it('même issue sous chaque politique', () => {
    for (const policy of ['current', 'written-rubrics'] as const) {
      const day = computeCalendarDay('2026-01-04', INPUT, { policy });
      expect(day.candidates.temporal.file).toBe('Tempora/Nat2-0');
      expect(describeDecision(day, 'holyNamePlacement').map((trace) => trace.option)).toEqual(['do']);
    }
  });
});
