// Point de décision lordsFeastsList (désaccord, question ouverte ; CR n. 16a, 17, 37c, 112a-b ; VAR
// n. 45a, 60) : DO lit la marque « Festum Domini » dans le domaine du calcul. La décision n'est consultée
// que si la marque de la messe diffère de celle de l'office (option single-list : celle de l'office).
// Fête fictive de IIe classe un dimanche de IIe classe (instantané de test).
import { describe, expect, it } from 'vitest';
import { computeTestDay, describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Pent06-0', 'Dominica VI;;Semiduplex;;5'),
    ...officeHeaders('Sancti/07-05', 'Festum fictum;;Duplex II classis;;5', 'Festum Domini', ['horas']),
    ...officeHeaders('Sancti/07-05', 'Festum fictum;;Duplex II classis;;5', 'Gloria', ['missa']),
  ],
  fixedEntries: [{ monthDay: '07-05', file: 'Sancti/07-05' }],
};
const OUTCOMES = { do: 'Sancti/07-05 autre fête', 'single-list': 'Sancti/07-05 fête du Seigneur' };

describe('lordsFeastsList', () => {
  it('messe, option do : sans la marque, le dimanche reste et gagne ; consultée une fois', () => {
    const day = computeTestDay('2026-07-05', INPUT, { domain: 'missa' });
    expect(day.day.precedence.winnerFile).toBe('Tempora/Pent06-0');
    expect(describeDayDecision(day, 'lordsFeastsList')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
    // Le modèle de b2 dit « ôté » : le dimanche gardé est noté sous une règle à part.
    const step = day.steps.find((item) => item.ruleId === 'occurrence.b2-sunday-kept');
    expect(step?.parameters).toEqual({ file: 'Tempora/Pent06-0', sanctoral: 'Sancti/07-05' });
    expect(day.steps.map((item) => item.ruleId)).not.toContain('occurrence.b2-sunday-under-lords-feast');
  });

  it('messe, option single-list : b2 ôte le dimanche, la fête gagne', () => {
    const overrides = { lordsFeastsList: 'single-list' } as const;
    const day = computeTestDay('2026-07-05', INPUT, { domain: 'missa', overrides });
    expect(day.day.occurrence.state.temporal.file).toBeNull();
    expect(day.day.precedence.winnerFile).toBe('Sancti/07-05');
    const step = day.steps.find((item) => item.ruleId === 'occurrence.b2-sunday-under-lords-feast');
    expect(step?.decision?.option).toBe('single-list');
    expect(day.steps.map((item) => item.ruleId)).not.toContain('occurrence.b2-sunday-kept');
  });

  it('office : marque de l’office, jamais consultée ; b2 ôte le dimanche', () => {
    const day = computeTestDay('2026-07-05', INPUT);
    expect(day.day.precedence.winnerFile).toBe('Sancti/07-05');
    expect(day.decisions).toEqual([]);
  });
});
