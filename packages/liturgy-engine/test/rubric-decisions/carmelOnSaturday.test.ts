// Point de décision carmelOnSaturday (confirmation, question ouverte ; CR n. 78, 112d) : le 16 juillet
// un samedi, office de la Vierge le samedi avec la mémoire du jour (07-16sab, T8). La messe, absente de
// missa, lit l'office (repli). Seule l'option de DO existe ; son issue est figée ici.
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';
import { rankHeaders } from '../support/calendar-data.ts';

const INPUT = {
  fixedEntries: [{ monthDay: '07-16', file: 'Sancti/07-16' }],
  headers: [
    ...rankHeaders('Sancti/07-16sab', 'Titulus;;Feria;;1.4;;ex C10', ['horas']),
    ...rankHeaders('Sancti/07-16', 'Titulus;;Duplex;;3'),
  ],
};

describe('carmelOnSaturday', () => {
  it('2022-07-16, un samedi : 07-16sab, lu dans l’office aussi pour la messe', () => {
    for (const domain of ['horas', 'missa'] as const) {
      const day = computeCalendarDay('2022-07-16', INPUT, { domain });
      expect(day.candidates.sanctoral.file).toBe('Sancti/07-16sab');
      expect(day.candidates.sanctoral.office?.readingDomain).toBe('horas');
      expect(describeDecision(day, 'carmelOnSaturday')).toEqual([
        { option: 'do', outcomes: { do: '07-16=07-16sab' }, optionsDisagree: false },
      ]);
    }
  });

  it('un autre jour : la fête du calendrier', () => {
    const day = computeCalendarDay('2023-07-16', INPUT);
    expect(day.candidates.sanctoral.file).toBe('Sancti/07-16');
    expect(day.decisions).toEqual([]);
  });
});
