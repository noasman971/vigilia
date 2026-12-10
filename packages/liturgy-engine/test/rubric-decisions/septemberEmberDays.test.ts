// Point de décision septemberEmberDays (confirmation, question ouverte ; YP, CR n. 19) : Quatre-Temps de
// septembre dans la semaine 093 (après le IIIe dimanche de septembre), mercredi du 18 au 24. Seule
// l'option de DO existe ; son issue est figée ici.
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';
import { rankHeaders } from '../support/calendar-data.ts';

const INPUT = {
  comment: { Hebdomadae: 'I.\nII.\nIII.\nIV.\nV.', Menses: 'Augusti\nSeptembris\nOctobris\nNovembris' },
  headers: [
    ...rankHeaders('Tempora/Pent17-2', 'Feria III;;Feria;;1;;'),
    ...rankHeaders('Tempora/Pent17-3', 'Feria IV;;Feria;;1;;'),
    ...rankHeaders('Tempora/Pent17-4', 'Feria V;;Feria;;1;;'),
    ...rankHeaders('Tempora/Pent17-5', 'Feria VI;;Feria;;1;;'),
    ...rankHeaders('Tempora/Pent17-6', 'Sabbato;;Feria;;1;;'),
    ...rankHeaders('Tempora/093-3', 'Feria IV Quattuor Temporum;;Feria major;;2.1'),
    ...rankHeaders('Tempora/093-5', 'Feria VI Quattuor Temporum;;Feria major;;2.1'),
    ...rankHeaders('Tempora/093-6', 'Sabbato Quattuor Temporum;;Feria major;;2.1'),
  ],
};

describe('septemberEmberDays', () => {
  it('2026-09-23 : mercredi de la semaine 093, en-têtes de Tempora/093-3', () => {
    const day = computeCalendarDay('2026-09-23', INPUT);
    expect(day.candidates.temporal.office).toMatchObject({ monthWeek: '093-3' });
    expect(day.candidates.temporal.office?.rank?.rank).toBe(2.1);
    expect(describeDecision(day, 'septemberEmberDays')).toEqual([
      { option: 'do', outcomes: { do: 'semaine 093-3' }, optionsDisagree: false },
    ]);
  });

  it.each([
    ['vendredi', '2026-09-25', '093-5'],
    ['samedi', '2026-09-26', '093-6'],
  ])('%s %s : %s, aussi un jour des Quatre-Temps', (_day, date, monthWeek) => {
    const day = computeCalendarDay(date, INPUT);
    expect(day.candidates.temporal.office).toMatchObject({ monthWeek });
    expect(day.candidates.temporal.office?.rank?.rank).toBe(2.1);
    expect(describeDecision(day, 'septemberEmberDays')).toEqual([
      { option: 'do', outcomes: { do: `semaine ${monthWeek}` }, optionsDisagree: false },
    ]);
  });

  it('jeudi de la même semaine : 093-4, sans en-têtes ni décision', () => {
    const day = computeCalendarDay('2026-09-24', INPUT);
    expect(day.candidates.temporal.office?.monthWeek).toBe('093-4');
    expect(describeDecision(day, 'septemberEmberDays')).toEqual([]);
  });

  it('mardi de la même semaine : pas un jour des Quatre-Temps', () => {
    const day = computeCalendarDay('2026-09-22', INPUT);
    expect(day.candidates.temporal.office?.monthWeek).toBe('093-2');
    expect(describeDecision(day, 'septemberEmberDays')).toEqual([]);
  });

  it('même issue à la messe et sous chaque politique', () => {
    const day = computeCalendarDay('2026-09-23', INPUT, { domain: 'missa', policy: 'current' });
    expect(day.candidates.temporal.office?.rank?.rank).toBe(2.1);
    expect(describeDecision(day, 'septemberEmberDays').map((trace) => trace.option)).toEqual(['do']);
  });
});
