// Antienne des petites heures et de Complies (docs/office.md, 4.1) : chaque source, dans l'ordre, sans base.
import { describe, expect, test } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { listRecordedSteps } from '../../../src/explanation/explanation-step.ts';
import { selectMinorHourAntiphon } from '../../../src/office/minor-hours/minor-hour-antiphon.ts';
import type { PsalterHour } from '../../../src/office/minor-hours/minor-hour-context.ts';
import { createTestMinorHour, listRules, type TestMinorHour } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const HOURS = ['prime', 'terce', 'sext', 'none', 'compline'] as const;

function readAntiphon(hour: PsalterHour, input: TestMinorHour): string {
  const antiphon = selectMinorHourAntiphon(createTestMinorHour({ ...input, hour }), hour);
  return antiphon.kind === 'said' ? antiphon.text : `<${antiphon.kind}>`;
}

/** Antienne des cinq heures. */
const readAll = (input: TestMinorHour) => HOURS.map((hour) => readAntiphon(hour, input));

const LAUDS =
  'Prima ficta.;;92\nSecunda ficta.;;99\nTertia ficta.;;62\nQuarta ficta.;;210\nQuinta ficta.;;148';
const PSALTER = [
  'Antiphona Prima 2 * ficta.',
  'Antiphona Tertia 2 * ficta.',
  'Antiphona Sexta 2 * ficta.',
  'Antiphona Nona 2 * ficta.',
  'Antiphona Completorium 2 * ficta.',
];
const COMPLINE = PSALTER[4]!;

describe('psautier', () => {
  test('antienne de la férie, son étiquette ôtée', () => {
    expect(readAll({})).toEqual(PSALTER);
  });

  test('antienne du dimanche quand les psaumes sont ceux du dimanche', () => {
    expect(readAntiphon('compline', { rank: 5, rule: 'Psalmi Dominica' })).toBe(
      'Antiphona Completorium 0 * ficta.',
    );
    expect(readAntiphon('terce', { rank: 5, rule: 'Psalmi Dominica' })).toBe('Antiphona Tertia 2 * ficta.');
  });

  test('source : la ligne du tableau', () => {
    const antiphon = selectMinorHourAntiphon(createTestMinorHour(), 'terce');
    expect(antiphon).toMatchObject({
      sources: [{ section: 'Tertia', lines: [5, 5], provenance: 'psalter' }],
    });
  });

  test('ligne absente : une absence, jamais un texte', () => {
    expect(selectMinorHourAntiphon(createTestMinorHour({ psalter: [] }), 'terce')).toEqual({
      kind: 'absence',
      file: 'Psalterium/Psalmi/Psalmi minor',
      section: 'Tertia',
    });
  });
});

describe('antiennes de Laudes (n. 167)', () => {
  const headers = officeSections(TEST_OFFICE_FILE, { 'Ant Laudes': LAUDS });
  const rule = 'Antiphonas horas';
  const fromLauds = ['Prima ficta.', 'Secunda ficta.', 'Tertia ficta.', 'Quinta ficta.'];

  test('Ire classe : la première, la 2e, la 3e et la 5e ; jamais à Complies', () => {
    expect(readAll({ rank: 6, rule, headers })).toEqual([...fromLauds, COMPLINE]);
    expect(readAll({ rank: 6, exCommuneRule: rule, headers })).toEqual([...fromLauds, COMPLINE]);
  });

  test('au-dessous de la Ire classe, ou sans le mot : le psautier', () => {
    expect(readAll({ rank: 5.9, rule, headers })).toEqual(PSALTER);
    expect(readAll({ rank: 6, headers })).toEqual(PSALTER);
  });

  test('du commun « ex », pas d’un commun « vide »', () => {
    const common = officeSections('Commune/C99', { 'Ant Laudes': LAUDS });
    const readFrom = (type: string) =>
      readAntiphon('sext', {
        rank: 6,
        rule,
        headers: common,
        day: { commune: { type, file: 'Commune/C99' } },
      });
    expect(readFrom('ex')).toBe('Tertia ficta.');
    expect(readFrom('vide')).toBe(PSALTER[2]);
  });

  test('moins de quatre antiennes : ce ne sont pas celles des psaumes', () => {
    const readWith = (text: string) =>
      readAntiphon('prime', {
        rank: 6,
        rule,
        headers: officeSections(TEST_OFFICE_FILE, { 'Ant Laudes': text }),
      });
    expect(readWith('Una.\nDuae.\nTres.')).toBe(PSALTER[0]);
    expect(readWith('Una.\nDuae.\nTres.\nQuattuor.')).toBe('Una.');
  });

  test('source et règle : le rang de l’antienne', () => {
    const context = createTestMinorHour({ hour: 'none', rank: 6, rule, headers });
    expect(selectMinorHourAntiphon(context, 'none')).toMatchObject({
      sources: [{ file: TEST_OFFICE_FILE, section: 'Ant Laudes', lines: [5, 5] }],
    });
    expect(listRules(context)).toEqual(['minorhour.lauds-antiphon']);
  });

  test('l’explication nomme l’antienne par son rang, depuis 1 (n. 167e-f)', () => {
    const numbers = (['prime', 'terce', 'sext', 'none'] as const).map((hour) => {
      const context = createTestMinorHour({ hour, rank: 6, rule, headers });
      selectMinorHourAntiphon(context, hour);
      return listRecordedSteps(context.texts.reader.decisions.recorder).map(({ parameters }) => parameters);
    });
    expect(numbers).toEqual([[{ number: 1 }], [{ number: 2 }], [{ number: 3 }], [{ number: 5 }]]);
  });
});

describe('antienne que l’office écrit pour l’heure', () => {
  const headers = officeSections(TEST_OFFICE_FILE, {
    'Ant Tertia': 'Propria ficta.;;109',
    'Ant Completorium': 'Numquam lecta.',
    'Ant Laudes': LAUDS,
  });

  test('elle passe avant celles de Laudes, à tout rang, sans ses psaumes', () => {
    expect(readAntiphon('terce', { headers })).toBe('Propria ficta.');
    expect(readAntiphon('terce', { headers, rank: 6, rule: 'Antiphonas horas' })).toBe('Propria ficta.');
  });

  test('elle passe avant celle du temps', () => {
    const own = officeSections('Tempora/Quad1-0', { 'Ant Tertia': 'Propria ficta.' });
    const day = { file: 'Tempora/Quad1-0', week: 'Quad1' };
    expect(readAll({ day, headers: own })).toEqual([
      'Tempus Quad 1.',
      'Propria ficta.',
      'Tempus Quad 3.',
      'Tempus Quad 5.',
      COMPLINE,
    ]);
  });

  test('Complies ne lit pas `[Ant Completorium]`, propre au Petit Office', () => {
    expect(readAntiphon('compline', { headers })).toBe(COMPLINE);
  });
});

describe('antienne du temps', () => {
  test('office du temps : Avent et Carême, pas à Complies ; l’office d’un saint garde le psautier', () => {
    const advent = { week: 'Adv2', date: parseCivilDate('2026-12-08') };
    const expected = ['Tempus Adv2 1.', 'Tempus Adv2 2.', 'Tempus Adv2 3.', 'Tempus Adv2 5.', COMPLINE];
    expect(readAll({ day: { ...advent, file: 'Tempora/Adv2-2' } })).toEqual(expected);
    expect(readAll({ day: advent })).toEqual(PSALTER);
  });

  test('du 17 au 23 décembre : celle de la férie, sauf le dimanche', () => {
    const readTerce = (date: string, dayOfWeek: 0 | 2) =>
      readAntiphon('terce', {
        day: { week: 'Adv2', date: parseCivilDate(date), dayOfWeek, file: 'Tempora/Adv2-2' },
      });
    expect(readTerce('2024-12-17', 2)).toBe('Tempus Adv43 2.');
    expect(readTerce('2024-12-23', 2)).toBe('Tempus Adv43 2.');
    expect(readTerce('2024-12-16', 2)).toBe('Tempus Adv2 2.');
    expect(readTerce('2024-12-24', 2)).toBe('Tempus Adv2 2.');
    expect(readTerce('2024-12-17', 0)).toBe('Tempus Adv2 2.');
  });

  test('temps pascal : la même partout, Complies et fêtes des saints comprises', () => {
    const paschal = Array<string>(5).fill('Alleluia ficta, allelúja.');
    expect(readAll({ day: { week: 'Pasc3' } })).toEqual(paschal);
    expect(readAll({ day: { week: 'Pasc3', file: 'Tempora/Pasc3-2' } })).toEqual(paschal);
  });

  test('temps ordinaire : le psautier', () => {
    expect(readAll({ day: { file: 'Tempora/Pent07-2', week: 'Pent07' } })).toEqual(PSALTER);
  });

  test('section du temps absente : une absence, pas l’antienne du psautier', () => {
    expect(readAntiphon('terce', { day: { week: 'Adv1', file: 'Tempora/Adv1-2' } })).toBe('<absence>');
  });
});

describe('règle notée, selon la source', () => {
  const listAntiphonRules = (hour: PsalterHour, input: TestMinorHour) => {
    const context = createTestMinorHour({ ...input, hour });
    selectMinorHourAntiphon(context, hour);
    return listRules(context);
  };
  const lent = { file: 'Tempora/Quad1-2', week: 'Quad1' };

  test('férie ordinaire, et office d’un saint : le psautier', () => {
    const feria = { file: 'Tempora/Pent07-2', week: 'Pent07' };
    expect(listAntiphonRules('terce', { day: feria })).toEqual(['minorhour.psalter-antiphon']);
    expect(listAntiphonRules('compline', {})).toEqual(['minorhour.psalter-antiphon']);
  });

  test('férie de Carême : le temps, sauf à Complies', () => {
    expect(listAntiphonRules('sext', { day: lent })).toEqual(['minorhour.season-antiphon']);
    expect(listAntiphonRules('compline', { day: lent })).toEqual(['minorhour.psalter-antiphon']);
  });

  test('temps pascal : son antienne, Complies comprises, puis son « Allelúja »', () => {
    for (const hour of HOURS) {
      expect(listAntiphonRules(hour, { day: { week: 'Pasc3' } }), hour).toEqual([
        'minorhour.paschal-antiphon',
        'psalmody.paschal-antiphon-alleluia',
      ]);
    }
  });
});

describe('sans antienne (n. 190)', () => {
  const headers = officeSections(TEST_OFFICE_FILE, { 'Ant Tertia': 'Propria ficta.' });

  test('la règle de l’office l’emporte sur tout', () => {
    const input = { rank: 6, rule: 'Antiphonas horas\nMinores sine Antiphona', headers };
    expect(readAll(input)).toEqual(Array(5).fill('<none>'));
    const context = createTestMinorHour(input);
    expect(selectMinorHourAntiphon(context, 'terce')).toEqual({ kind: 'none', reason: 'rule' });
    expect(listRules(context)).toEqual(['minorhour.without-antiphon']);
  });

  test('celle du commun ne compte pas', () => {
    expect(readAntiphon('sext', { exCommuneRule: 'Minores sine Antiphona' })).toBe(PSALTER[2]);
  });
});

describe('« Allelúja » du temps pascal', () => {
  test('ajouté à une antienne propre, et noté', () => {
    const headers = officeSections(TEST_OFFICE_FILE, { 'Ant Tertia': 'Propria * ficta.' });
    const context = createTestMinorHour({ day: { week: 'Pasc3' }, headers });
    expect(selectMinorHourAntiphon(context, 'terce')).toMatchObject({ text: 'Propria * ficta, allelúja.' });
    expect(listRules(context)).toEqual(['minorhour.proper-antiphon', 'psalmody.paschal-antiphon-alleluia']);
  });
});
