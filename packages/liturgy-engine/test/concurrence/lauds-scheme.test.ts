// Schéma de Laudes (lot L6 ; docs/office.md, section 4.2 ; `hc` l. 1962-1988, 1636-1656) : temps de pénitence,
// Quatre-Temps, offices du temps seulement, et « Laudes 2 » de la règle.
import { describe, expect, it } from 'vitest';
import { computeLaudsScheme, type LaudsSchemeInput } from '../../src/concurrence/lauds-scheme.ts';
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';

const FERIA: LaudsSchemeInput = {
  date: parseCivilDate('2026-07-08'),
  dayOfWeek: 3,
  week: 'Pent06',
  file: 'Tempora/Pent06-3',
  rule: parseRuleLines(''),
  rankLine: 'Feria quarta;;Feria;;1',
  otherRankLines: ['', ''],
};
const schemeOf = (changes: Partial<LaudsSchemeInput>) => computeLaudsScheme({ ...FERIA, ...changes });

describe('computeLaudsScheme', () => {
  it('per annum : le premier', () => {
    expect(schemeOf({})).toBe(1);
  });

  it('Avent, sauf le dimanche ; de la Septuagésime à Pâques, dimanche compris', () => {
    expect(schemeOf({ week: 'Adv2' })).toBe(2);
    expect(schemeOf({ week: 'Adv2', dayOfWeek: 0 })).toBe(1);
    for (const week of ['Quadp1', 'Quad3']) {
      expect(schemeOf({ week })).toBe(2);
      expect(schemeOf({ week, dayOfWeek: 0 })).toBe(2);
    }
  });

  it('un saint garde le premier ; un office du temps se reconnaît à son dossier', () => {
    expect(schemeOf({ week: 'Quad3', file: 'Sancti/03-19' })).toBe(1);
    expect(schemeOf({ week: 'Adv2', file: 'Commune/C10a' })).toBe(1);
    expect(schemeOf({ week: 'Adv2', rankLine: 'Sanctæ Mariæ Sabbato;;Simplex;;1.3' })).toBe(1);
    expect(schemeOf({ week: 'Adv2', rankLine: 'Beatæ Mariæ Virginis;;Simplex;;1.3' })).toBe(1);
  });

  it('Quatre-Temps de septembre : mercredi, vendredi, samedi, d’après l’un des trois titres', () => {
    const september = { date: parseCivilDate('2026-09-16'), week: 'Pent16' } as const;
    const ember = 'Feria Quarta Quattuor Temporum Septembris;;Feria major;;4.9';
    for (const dayOfWeek of [3, 5, 6] as const) {
      expect(schemeOf({ ...september, dayOfWeek, rankLine: ember })).toBe(2);
    }
    for (const dayOfWeek of [0, 1, 2, 4] as const) {
      expect(schemeOf({ ...september, dayOfWeek, rankLine: ember })).toBe(1);
    }
    expect(schemeOf({ ...september, otherRankLines: [ember, ''] })).toBe(2);
    expect(schemeOf({ ...september, otherRankLines: ['', ember] })).toBe(2);
    expect(schemeOf(september)).toBe(1);
    // Le nom ne vaut qu'en septembre.
    expect(schemeOf({ rankLine: ember })).toBe(1);
  });

  it('Quatre-Temps de la Pentecôte : le premier, au temps pascal', () => {
    expect(schemeOf({ week: 'Pasc7', date: parseCivilDate('2026-05-27') })).toBe(1);
  });

  it('« Laudes 2 » dans la règle : à tout office, en tout temps', () => {
    const rule = parseRuleLines('Laudes 2');
    expect(schemeOf({ rule })).toBe(2);
    expect(schemeOf({ rule, file: 'Sancti/11-02', week: 'Pent24' })).toBe(2);
  });
});
