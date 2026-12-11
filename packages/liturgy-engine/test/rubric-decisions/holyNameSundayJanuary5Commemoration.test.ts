// Point de décision holyNameSundayJanuary5Commemoration (désaccord, question ouverte ; CR n. 17, 111b,
// 111c) : Saint Nom un dimanche 5 janvier. Option do : la branche c5 ôte S. Télesphore
// (`Sancti/01-05cc`, 1.1) ; option commemorate : il reste, pour une mémoire (lot P11). Le gagnant ne
// change pas.
import { describe, expect, it } from 'vitest';
import {
  describeDayDecision,
  computeTestDay,
  listRuleIds,
  officeHeaders,
} from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Nat2-0', 'Titulus primus;;Duplex 2 class;;5;;', 'Festum Domini'),
    ...officeHeaders('Sancti/01-05cc', 'Titulus secundus;;Simplex;;1.1;;vide C2b-1'),
    ...officeHeaders('Sancti/06-21', 'Titulus tertius;;Duplex;;3;;vide C4'),
    ...officeHeaders('Tempora/Pent04-0', 'Dominica IV;;Semiduplex;;5'),
  ],
  fixedEntries: [
    { monthDay: '01-05', file: 'Sancti/01-05cc' },
    { monthDay: '06-21', file: 'Sancti/06-21' },
  ],
};
const OUTCOMES = { do: 'Sancti/01-05cc ôté', commemorate: 'Sancti/01-05cc gardé pour une mémoire' };

describe('holyNameSundayJanuary5Commemoration', () => {
  it('option do (2020-01-05) : c5 ôte le saint ; le Saint Nom gagne', () => {
    const day = computeTestDay('2020-01-05', INPUT);
    expect(day.day.occurrence.state.sanctoral.file).toBeNull();
    expect(day.day.precedence.winnerFile).toBe('Tempora/Nat2-0');
    expect(describeDayDecision(day, 'holyNameSundayJanuary5Commemoration')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
    const step = day.steps.find((item) => item.ruleId === 'occurrence.c5-sanctoral-on-sunday');
    expect(step?.parameters).toEqual({ file: 'Sancti/01-05cc' });
    expect(listRuleIds(day)).not.toContain('occurrence.c5-holy-name-saint-kept');
  });

  it('option commemorate : le saint reste candidat, noté sous sa règle ; le gagnant ne change pas', () => {
    const overrides = { holyNameSundayJanuary5Commemoration: 'commemorate' } as const;
    for (const domain of ['horas', 'missa'] as const) {
      const day = computeTestDay('2020-01-05', INPUT, { domain, overrides });
      expect(day.day.occurrence.state.sanctoral.file).toBe('Sancti/01-05cc');
      expect(day.day.occurrence.winner.ruleId).toBe('occurrence.temporal-by-default');
      expect(day.day.precedence.winnerFile).toBe('Tempora/Nat2-0');
      const decision = day.decisions.find(
        (item) => item.decisionId === 'holyNameSundayJanuary5Commemoration',
      );
      expect(decision).toMatchObject({ option: 'commemorate', isOverride: true });
      // Le modèle de c5 dit « ôté » : le saint gardé est noté sous une règle à part.
      const kept = day.steps.find((item) => item.ruleId === 'occurrence.c5-holy-name-saint-kept');
      expect(kept).toMatchObject({ parameters: { file: 'Sancti/01-05cc' }, decision });
      expect(listRuleIds(day)).not.toContain('occurrence.c5-sanctoral-on-sunday');
    }
  });

  it('c5 un autre dimanche : décision non consultée', () => {
    const day = computeTestDay('2026-06-21', INPUT);
    expect(day.steps.map((step) => step.ruleId)).toContain('occurrence.c5-sanctoral-on-sunday');
    expect(day.decisions).toEqual([]);
  });
});
