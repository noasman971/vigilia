// Quels psaumes disent les petites heures et Complies (docs/office.md, 4.1) : chaque branche, sans base.
import { describe, expect, test } from 'vitest';
import type { DayOfWeek } from '../../../src/dates/civil-date.ts';
import type { PsalterHour } from '../../../src/office/minor-hours/minor-hour-context.ts';
import {
  selectMinorHourPsalms,
  selectPsalterDay,
} from '../../../src/office/minor-hours/minor-hour-psalms.ts';
import { officeSections } from '../../support/office-texts.ts';
import { createTestMinorHour, listRules, type TestMinorHour } from '../../support/minor-hours.ts';

const SUNDAY_RULE = 'Psalmi Dominica';

/** Jour du psautier à Tierce et à Complies. */
const readDays = (input: TestMinorHour) =>
  (['terce', 'compline'] as const).map((hour) =>
    selectPsalterDay(createTestMinorHour({ ...input, hour }), hour),
  );

/** Numéros des psaumes. */
function readNumbers(hour: PsalterHour, input: TestMinorHour): readonly number[] {
  const list = selectMinorHourPsalms(createTestMinorHour({ ...input, hour }), hour);
  if ('kind' in list) throw new Error('Liste absente.');
  return list.psalms.map(({ number }) => number);
}

describe('férie ou dimanche', () => {
  test.each<[string, TestMinorHour, readonly DayOfWeek[]]>([
    ['sans « Psalmi Dominica » : la férie, même en Ire classe', { rank: 6 }, [2, 2]],
    ['Ire classe : le dimanche partout (n. 167)', { rank: 6, rule: SUNDAY_RULE }, [0, 0]],
    ['IIe classe : le dimanche à Complies seulement (n. 168)', { rank: 5, rule: SUNDAY_RULE }, [2, 0]],
    ['entre les deux : comme la IIe classe', { rank: 5.9, rule: SUNDAY_RULE }, [2, 0]],
    ['IIIe classe : la férie (n. 169)', { rank: 4.9, rule: SUNDAY_RULE }, [2, 2]],
    ['« Psalmi minores Dominica » vaut de même', { rank: 6, rule: 'Psalmi minores Dominica' }, [0, 0]],
    ['le mot est dans la règle du commun « ex »', { rank: 6, exCommuneRule: SUNDAY_RULE }, [0, 0]],
    [
      '« Horas1960 feria » l’emporte sur la règle et sur celle du commun',
      { rank: 5, rule: 'Horas1960 feria\nPsalmi Dominica', exCommuneRule: SUNDAY_RULE },
      [2, 2],
    ],
  ])('%s', (_name, input, expected) => {
    expect(readDays(input)).toEqual(expected);
  });

  test('un commun est un office de saint : samedi de la Vierge', () => {
    const day = { file: 'Commune/C10', dayOfWeek: 6, title: 'Sabbato ficto' } as const;
    expect(readDays({ day, rank: 1.3, rule: SUNDAY_RULE })).toEqual([6, 6]);
  });

  test('office du temps : le mot vaut à tout rang, sauf dans l’octave de Noël (n. 175)', () => {
    const readTemporal = (file: string) => readDays({ day: { file }, rank: 5, rule: SUNDAY_RULE });
    expect(readTemporal('Tempora/Pasc0-2')).toEqual([0, 0]);
    expect(readTemporal('Tempora/Nat29')).toEqual([2, 0]);
    expect(readTemporal('Tempora/Nat30')).toEqual([2, 0]);
  });
});

describe('Complies du samedi soir, office du dimanche (n. 166b)', () => {
  const saturday = {
    dayOfWeek: 6,
    side: 1,
    file: 'Tempora/Pent07-0',
    week: 'Pent07',
    title: 'Dominica ficta',
  } as const;
  const readCompline = (input: TestMinorHour) => readDays(input)[1];

  test('psaumes du samedi, même si la règle demande le dimanche', () => {
    expect(readCompline({ day: saturday, rank: 5, rule: SUNDAY_RULE })).toBe(6);
  });

  test('au rang d’une Ire classe, le dimanche revient (n. 167b)', () => {
    expect(readCompline({ day: saturday, rank: 6, rule: SUNDAY_RULE })).toBe(0);
    expect(readCompline({ day: saturday, rank: 6 })).toBe(6);
  });

  test('au temps de Noël, et pour un office qui n’est pas du dimanche, la règle vaut', () => {
    expect(readCompline({ day: { ...saturday, week: 'Nat1' }, rank: 5, rule: SUNDAY_RULE })).toBe(0);
    expect(readCompline({ day: { ...saturday, title: 'Festum fictum' }, rank: 5, rule: SUNDAY_RULE })).toBe(
      0,
    );
  });

  test('un autre soir, un office dit « Dominica » suit la règle', () => {
    expect(readCompline({ day: { ...saturday, dayOfWeek: 0 }, rank: 5, rule: SUNDAY_RULE })).toBe(0);
  });
});

describe('Prime', () => {
  const sunday = { dayOfWeek: 0, file: 'Tempora/Pent07-0', week: 'Pent07', title: 'Dominica ficta' } as const;

  test('fête de Ire classe : 53 au lieu du premier psaume (n. 167e)', () => {
    expect(readNumbers('prime', { rank: 6, rule: SUNDAY_RULE })).toEqual([53, 118, 118]);
    expect(readNumbers('prime', { rank: 6, exCommuneRule: SUNDAY_RULE })).toEqual([53, 118, 118]);
    expect(readNumbers('terce', { rank: 6, rule: SUNDAY_RULE })).toEqual([1, 2]);
  });

  test('sans « Psalmi Dominica », ou au-dessous de la Ire classe : le psaume de la férie', () => {
    expect(readNumbers('prime', { rank: 6 })).toEqual([21, 22]);
    expect(readNumbers('prime', { rank: 5, rule: SUNDAY_RULE })).toEqual([21, 22]);
  });

  test('dimanche : 117, sauf au temps de Noël et le dimanche après l’Ascension', () => {
    const readSunday = (week: string) => {
      const day = { ...sunday, week };
      return readNumbers('prime', { day, rank: 6, rule: SUNDAY_RULE })[0];
    };
    expect(readSunday('Pent07')).toBe(117);
    expect(readSunday('Nat1')).toBe(53);
    expect(readSunday('Pasc6')).toBe(53);
  });

  test('second schéma de Laudes (n. 197), ou « Prima=53 » : 53 remplace le 117', () => {
    expect(readNumbers('prime', { day: sunday, rank: 5, laudsScheme: 2 })[0]).toBe(53);
    expect(readNumbers('prime', { day: sunday, rank: 5, rule: 'Prima=53' })[0]).toBe(53);
    expect(readNumbers('prime', { day: sunday, rank: 5 })[0]).toBe(117);
  });

  test('second schéma un jour sans 117 : rien ne change, le psaume entre crochets ne se dit pas', () => {
    const context = createTestMinorHour({ hour: 'prime', laudsScheme: 2 });
    const list = selectMinorHourPsalms(context, 'prime');
    expect('kind' in list ? null : list.psalms.map(({ number }) => number)).toEqual([21, 22]);
    expect(listRules(context)).toEqual(['minorhour.weekday-psalms']);
  });

  test('Trinité : le symbole suit les psaumes, ce dimanche seulement (n. 203)', () => {
    const readTrinity = (dayOfWeek: DayOfWeek) =>
      readNumbers('prime', { day: { ...sunday, week: 'Pent01', dayOfWeek }, rank: 6, rule: SUNDAY_RULE }).at(
        -1,
      );
    expect(readTrinity(0)).toBe(234);
    expect(readTrinity(1)).toBe(118);
  });

  test('versets lus avec leur lettre, et la source avec sa ligne', () => {
    const list = selectMinorHourPsalms(createTestMinorHour({ hour: 'prime', day: sunday }), 'prime');
    if ('kind' in list) throw new Error('Liste absente.');
    expect(list.psalms[1]).toEqual({
      number: 118,
      from: { verse: 1, letter: null },
      to: { verse: 16, letter: 'b' },
    });
    expect(list.psalmSources).toMatchObject([
      { file: 'Psalterium/Psalmi/Psalmi minor', section: 'Prima', lines: [2, 2], provenance: 'psalter' },
    ]);
  });
});

describe('explication et lacunes', () => {
  test.each<[PsalterHour, TestMinorHour, readonly string[]]>([
    ['terce', {}, ['minorhour.weekday-psalms']],
    ['terce', { rank: 6, rule: SUNDAY_RULE }, ['minorhour.sunday-psalms']],
    ['compline', {}, ['compline.weekday-psalms']],
    ['compline', { rank: 5, rule: SUNDAY_RULE }, ['compline.sunday-psalms']],
    [
      'prime',
      { rank: 6, rule: SUNDAY_RULE, day: { week: 'Pent01', dayOfWeek: 0 } },
      ['minorhour.sunday-psalms', 'minorhour.psalm-53-at-prime', 'minorhour.athanasian-creed'],
    ],
  ])('%s', (hour, input, expected) => {
    const context = createTestMinorHour({ ...input, hour });
    selectMinorHourPsalms(context, hour);
    // Relue, la partie ne note rien de plus.
    selectMinorHourPsalms(context, hour);
    expect(listRules(context)).toEqual(expected);
  });

  test('une liste absente est une absence ; une liste illisible, une erreur', () => {
    const TABLE = 'Psalterium/Psalmi/Psalmi minor';
    const day = { dayOfWeek: 0 } as const;
    expect(selectMinorHourPsalms(createTestMinorHour({ day, psalter: [] }), 'terce')).toEqual({
      kind: 'absence',
      file: TABLE,
      section: 'Tertia',
    });
    const psalter = officeSections(TABLE, { Tertia: 'A = Ficta.\nnon psalmus' });
    expect(() => selectMinorHourPsalms(createTestMinorHour({ day, psalter }), 'terce')).toThrow(/illisible/u);
  });
});
