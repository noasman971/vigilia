// Semaine du mois que DO garde le soir (lot L7 ; docs/office.md, section 3.4) : dernière lecture d'un fichier qui en a une.
import { describe, expect, it } from 'vitest';
import { findLastMonthWeekDay, type EveningReadings } from '../../src/concurrence/evening-month-week.ts';

const FERIA = 'Tempora/Pent12-3';
const NONE: EveningReadings = {
  scriptureFile: null,
  communeFile: null,
  retained: null,
  isRetainedNextDay: false,
  winnerFile: 'Sancti/08-19',
  isNextDay: false,
  nextDayMemories: [],
  dayMemories: [],
  temporalFile: null,
  nextTemporalFile: null,
};

describe('dernière lecture (hc l. 1660-1678 ; SS l. 860-917)', () => {
  it('aucun fichier à semaine du mois : aucune', () => {
    expect(findLastMonthWeekDay(NONE)).toBeNull();
    // Le temps de l'Avent et du Carême n'a pas de semaine du mois.
    expect(findLastMonthWeekDay({ ...NONE, temporalFile: 'Tempora/Adv1-3' })).toBeNull();
  });

  it.each<[string, Partial<EveningReadings>, 'today' | 'tomorrow']>([
    ['Écriture', { scriptureFile: FERIA }, 'today'],
    ['mémoire retenue du jour', { retained: FERIA }, 'today'],
    ['mémoire retenue du lendemain', { retained: FERIA, isRetainedNextDay: true }, 'tomorrow'],
    ['office du jour', { winnerFile: FERIA }, 'today'],
    ['office du lendemain', { winnerFile: FERIA, isNextDay: true }, 'tomorrow'],
    ['mémoire empêchée du lendemain', { nextDayMemories: [FERIA] }, 'tomorrow'],
    ['mémoire empêchée du jour', { dayMemories: [FERIA] }, 'today'],
    ['temporal du jour', { temporalFile: FERIA }, 'today'],
    ['temporal du lendemain', { nextTemporalFile: FERIA }, 'tomorrow'],
  ])('%s', (_case, readings, day) => {
    expect(findLastMonthWeekDay({ ...NONE, ...readings })).toBe(day);
  });

  it('l’ordre : de l’Écriture, lue la dernière, au temporal du lendemain, lu le premier', () => {
    const all: EveningReadings = {
      ...NONE,
      scriptureFile: FERIA,
      retained: FERIA,
      isRetainedNextDay: true,
      dayMemories: [FERIA],
      nextTemporalFile: FERIA,
    };
    expect(findLastMonthWeekDay(all)).toBe('today');
    expect(findLastMonthWeekDay({ ...all, scriptureFile: null })).toBe('tomorrow');
    expect(findLastMonthWeekDay({ ...all, scriptureFile: null, retained: null })).toBe('today');
    expect(
      findLastMonthWeekDay({
        ...all,
        scriptureFile: null,
        retained: null,
        dayMemories: [],
        temporalFile: FERIA,
      }),
    ).toBe('today');
    expect(findLastMonthWeekDay({ ...NONE, winnerFile: FERIA, nextDayMemories: [FERIA] })).toBe('today');
  });
});
