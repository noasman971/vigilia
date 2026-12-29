// Petit Office à l'heure d'un office du jour (lot L16 ; docs/office.md, section 12), sans base. *Te Deum* :
// rubric-decisions/littleOfficeTeDeum.test.ts. Bornes des formulaires : little-office-formulary.test.ts.
import { describe, expect, it } from 'vitest';
import type { HourOffice } from '../../../src/office/office-types.ts';
import { computeLittleOffice } from '../../../src/office/little-office/little-office.ts';
import { createTestCalendarData } from '../../support/calendar-data.ts';
import { createTestHourContext } from '../../support/hour-context.ts';
import { computeTestLittleOffice, listLittleOfficeRules } from '../../support/little-office.ts';

describe('computeLittleOffice', () => {
  it('garde du jour la date, la férie, l’heure, le côté et la semaine', () => {
    const office = computeTestLittleOffice({
      date: '2026-07-11',
      office: { dayOfWeek: 6, hour: 'vespers', side: 1, week: 'Pent07', file: 'Tempora/Pent07-0' },
    });
    expect(office).toMatchObject({
      kind: 'little-office',
      date: { year: 2026, month: 7, day: 11 },
      dayOfWeek: 6,
      hour: 'vespers',
      side: 1,
      week: 'Pent07',
    });
  });

  it('rang, règle et commun du formulaire, jamais ceux du jour ; ni mémoire, ni Écriture, sauf la règle de celle-ci', () => {
    const office = computeTestLittleOffice({
      commune: 'C4a',
      rule: ['9 lectiones'],
      commemorationRule: ['Laudes Litania'],
      scriptureRule: ['Laudes Litania'],
      office: { rank: 6, laudsScheme: 2 },
    });
    expect(office).toMatchObject({ file: 'Commune/C12', rank: 1, laudsScheme: 1 });
    expect(office.commune).toEqual({ type: 'ex', name: 'C11' });
    expect(office.ruleLines.office.lines).toContain('Votive nocturn');
    expect(office.ruleLines.office.text).not.toContain('9 lectiones');
    expect(office.ruleLines.commune?.lines).toEqual(['Psalmi Dominica', 'Antiphonas horas']);
    expect(office.ruleLines).toMatchObject({ exCommune: null, commemoration: null });
    // Lue par les litanies des Rogations d'avril seules (`sp` l. 364).
    expect(office.ruleLines.scripture?.lines).toEqual(['Laudes Litania']);
    expect(computeTestLittleOffice().ruleLines.scripture).toBeNull();
    for (const field of ['commemorations', 'commemorated', 'concurrent', 'scriptureFile', 'color']) {
      expect(office, field).not.toHaveProperty(field);
    }
  });

  it('impose le commun de la Vierge aux formulaires qui ne le nomment pas', () => {
    for (const week of ['Adv1', 'Quad2']) {
      const office = computeTestLittleOffice({ office: { week } });
      expect(office.commune, week).toEqual({ type: 'ex', name: 'C11' });
      expect(office.ruleLines.commune?.lines, week).toContain('Psalmi Dominica');
    }
  });

  it('lit la règle au temps de l’heure : pas de *Te Deum* de Noël après la Septuagésime', () => {
    const readTeDeum = (date: string, week: string) =>
      computeTestLittleOffice({ date, office: { week } }).ruleLines.office.lines.filter((line) =>
        line.endsWith('Te Deum'),
      );
    expect(readTeDeum('2026-01-20', 'Epi2')).toEqual(['Feria Te Deum']);
    expect(readTeDeum('2035-01-23', 'Quadp1')).toEqual(['no Te Deum']);
  });

  it('explique le formulaire et ce qui vient du commun ; au temps pascal, l’absence d’« Allelúja »', () => {
    const office = computeTestLittleOffice();
    expect(listLittleOfficeRules(office)).toEqual(['ordinary-formulary', 'apart-from-the-day']);
    expect(office.explanation.steps[0]!.parameters).toEqual({ file: 'Commune/C12' });
    expect(office.explanation.decisions).toEqual([]);
    // Chaque semaine du temps pascal, les octaves de Pâques et de la Pentecôte comprises ; pas les Rameaux ni la Trinité.
    const WITHOUT = 'without-paschal-alleluia';
    for (const week of [0, 1, 2, 3, 4, 5, 6, 7].map((number) => `Pasc${number}`)) {
      const rules = listLittleOfficeRules(computeTestLittleOffice({ office: { week } }));
      expect(rules, week).toEqual(['ordinary-formulary', 'apart-from-the-day', WITHOUT]);
    }
    for (const week of ['Quad6', 'Pent01']) {
      expect(listLittleOfficeRules(computeTestLittleOffice({ office: { week } })), week).not.toContain(
        WITHOUT,
      );
    }
  });

  it('un formulaire absent de la base : une erreur qui le nomme', () => {
    const day = createTestHourContext().office as HourOffice;
    const settings = { policy: 'divinum-officium', overrides: {} } as const;
    expect(() => computeLittleOffice(day, createTestCalendarData(), settings)).toThrow(/Commune\/C12\./u);
  });
});
