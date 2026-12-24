// Point d'entrée `computeLiturgicalDay` (lot P10 ; ADR 0008, sections 3.4 et 3.5) : champs du jour,
// explication (étapes et décisions), ligne du tableau n. 91 ; mémoires de Laudes (lot P11) ; couleur de
// l'office (lot P14). Instantané de test, titres de remplissage.
import { describe, expect, it } from 'vitest';
import { computeLiturgicalDay } from '../src/compute-day.ts';
import { parseCivilDate } from '../src/dates/civil-date.ts';
import { getPrecedenceTableEntry } from '../src/precedence/precedence-table.ts';
import { createTestCalendarData } from './support/calendar-data.ts';
import { commemoratedHeaders } from './support/commemorations.ts';
import { CLASS_COMMENT, officeHeaders } from './support/liturgical-day.ts';

/** 2026-07-07 (mardi, `Pent06-2`) : férie, et un saint de IIIe classe s'il est donné. */
function createData(withSaint: boolean) {
  return createTestCalendarData({
    headers: [
      ...officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1'),
      ...officeHeaders('Sancti/07-07', 'Titulus;;Duplex;;3;;vide C4'),
    ],
    fixedEntries: withSaint ? [{ monthDay: '07-07', file: 'Sancti/07-07' }] : [],
    comment: CLASS_COMMENT,
  });
}

describe('computeLiturgicalDay', () => {
  it('jour de l’office : champs, gagnant, classe, ligne du tableau n. 91, couleur, explication', () => {
    const date = parseCivilDate('2026-07-07');
    const day = computeLiturgicalDay(date, createData(true), { policy: 'current', overrides: {} });
    expect(day).toMatchObject({ date, dayOfWeek: 2, temporalKey: 'Pent06-2', policy: 'current' });
    expect(day.season).toEqual({ season: 'per-annum', period: 'after-pentecost' });
    expect(day.office.domain).toBe('horas');
    expect(day.office.precedence.winnerFile).toBe('Sancti/07-07');
    expect(day.office.liturgicalClass).toMatchObject({ classNumber: 3, label: 'III. classis' });
    expect(typeof day.office.precedenceSlot).toBe('number');
    expect(day.precedenceEntry).toEqual(getPrecedenceTableEntry(day.office.precedenceSlot as number));
    const ruleIds = day.explanation.steps.map((step) => step.ruleId);
    expect(ruleIds).toEqual([
      'season.after-pentecost',
      'occurrence.saint-above-temporal',
      'class.label',
      'precedence.table-number',
      'color.saints-not-martyrs',
    ]);
    expect(day.color).toEqual({
      color: 'white',
      permittedColor: null,
      ruleId: 'color.saints-not-martyrs',
      parts: [],
    });
    expect(day.explanation.decisions).toEqual([]);
  });

  it('la politique est celle des réglages ; l’explication est propre à chaque calcul', () => {
    const date = parseCivilDate('2026-07-07');
    const first = computeLiturgicalDay(date, createData(false), {
      policy: 'divinum-officium',
      overrides: {},
    });
    const second = computeLiturgicalDay(date, createData(false), {
      policy: 'divinum-officium',
      overrides: {},
    });
    expect(first.policy).toBe('divinum-officium');
    expect(first.office.precedence.winnerFile).toBe('Tempora/Pent06-2');
    expect(first.explanation.steps).toEqual(second.explanation.steps);
    expect(first.explanation.steps).not.toBe(second.explanation.steps);
  });
  it('mémoires de Laudes : champ laudesCommemorations, étape notée dans l’explication', () => {
    const data = createTestCalendarData({
      headers: [
        ...officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1'),
        ...officeHeaders('Sancti/07-07', 'Titulus;;Duplex;;3;;vide C4'),
        ...commemoratedHeaders('Sancti/07-07a', 'Titulus;;Simplex;;1.1;;vide C2'),
      ],
      fixedEntries: ['Sancti/07-07', 'Sancti/07-07a'].map((file) => ({ monthDay: '07-07', file })),
      comment: CLASS_COMMENT,
    });
    const day = computeLiturgicalDay(parseCivilDate('2026-07-07'), data, {
      policy: 'current',
      overrides: {},
    });
    expect(day.laudesCommemorations.map((item) => item.id)).toEqual(['Sancti/07-07a']);
    const step = day.explanation.steps.find((item) => item.ruleId === 'commemorations.lauds-list');
    expect(step?.parameters).toEqual({ list: 'Sancti/07-07a' });
  });
});
