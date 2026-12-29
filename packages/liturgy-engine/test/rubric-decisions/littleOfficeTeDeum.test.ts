// Point de décision littleOfficeTeDeum (en attente ; réglage do, seule option) : *Te Deum* du Petit Office quand son
// formulaire l'ôte. DO le rend si l'office du jour a le commun de la Vierge (`hc` l. 1922). Aucune règle écrite. Textes de
// remplissage.
import { describe, expect, it } from 'vitest';
import type { LittleOffice } from '../../src/office/office-types.ts';
import { computeTestLittleOffice, listLittleOfficeRules, type TestDay } from '../support/little-office.ts';

const LENT: TestDay = { date: '2026-02-11', commune: 'C11', office: { hour: 'matins', week: 'Quadp2' } };

const listTeDeumLines = ({ ruleLines }: LittleOffice): readonly string[] =>
  ruleLines.office.lines.filter((line) => line.includes('Te Deum'));

describe('littleOfficeTeDeum', () => {
  it('do : une fête de la Vierge le rend, et l’explication le dit', () => {
    const office = computeTestLittleOffice(LENT);
    expect(listTeDeumLines(office)).toEqual(['Feria Te Deum']);
    expect(office.explanation.decisions).toMatchObject([
      {
        decisionId: 'littleOfficeTeDeum',
        option: 'do',
        isDoOption: true,
        optionsDisagree: false,
        outcomes: { do: 'Te Deum dit' },
      },
    ]);
    expect(listLittleOfficeRules(office)).toContain('te-deum-of-the-day');
    expect(office.explanation.steps.at(-1)!.decision?.decisionId).toBe('littleOfficeTeDeum');
  });

  it('do : aussi à l’Annonciation, sous le formulaire de l’Avent', () => {
    const office = computeTestLittleOffice({
      date: '2026-03-25',
      commune: 'C11',
      office: { hour: 'matins', week: 'Quad5', file: 'Sancti/03-25' },
    });
    expect(office.file).toBe('Commune/C12A');
    expect(listTeDeumLines(office)).toEqual(['Feria Te Deum']);
  });

  it('même réponse sous toute politique : une seule option', () => {
    for (const policy of ['current', 'written-rubrics', 'divinum-officium'] as const) {
      const office = computeTestLittleOffice(LENT, { policy, overrides: {} });
      expect(listTeDeumLines(office), policy).toEqual(['Feria Te Deum']);
    }
  });

  it.each<[string, TestDay, string]>([
    ['un autre commun', { ...LENT, commune: 'C4a' }, 'no Te Deum'],
    ['aucun commun', { date: '2026-02-11', office: LENT.office! }, 'no Te Deum'],
    ['le samedi de la Vierge', { ...LENT, commune: 'C10' }, 'no Te Deum'],
    ['une autre heure', { ...LENT, office: { ...LENT.office, hour: 'lauds' } }, 'no Te Deum'],
    [
      'un formulaire qui le dit',
      { ...LENT, date: '2026-08-05', office: { hour: 'matins' } },
      'Feria Te Deum',
    ],
  ])('non consultée : %s', (_, day, line) => {
    const office = computeTestLittleOffice(day);
    expect(listTeDeumLines(office)).toEqual([line]);
    expect(office.explanation.decisions).toEqual([]);
  });
});
