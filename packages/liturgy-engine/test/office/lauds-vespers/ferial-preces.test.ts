// Quand se disent les preces de Laudes et de Vêpres (docs/office.md, 7.2 ; CR n. 260) : chaque branche, sans base.
import { describe, expect, test } from 'vitest';
import type { DayOfWeek } from '../../../src/dates/civil-date.ts';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { hasFerialPreces, readFerialPreces } from '../../../src/office/lauds-vespers/ferial-preces.ts';
import { officeSections } from '../../support/office-texts.ts';
import { createTestMajorHour, listMajorRules, type TestMajorHour } from '../../support/major-hours.ts';

const DAYS: readonly DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];

/** Office du temps d'une semaine. */
const temporal = (week: string, more: TestMajorHour = {}): TestMajorHour => ({
  ...more,
  day: { week, file: `Tempora/${week}-2`, title: 'Feria ficta', ...more.day },
});

/** Féries dont Laudes, puis Vêpres, disent les preces. */
const listDays = (input: TestMajorHour) =>
  (['lauds', 'vespers'] as const).map((hour) =>
    DAYS.filter((dayOfWeek) =>
      hasFerialPreces(createTestMajorHour({ ...input, hour, day: { ...input.day, dayOfWeek } }), hour),
    ),
  );

const NEVER = [[], []];
const WEDNESDAY_AND_FRIDAY = [
  [3, 5],
  [3, 5],
];
const EMBER_DAYS = [
  [3, 5, 6],
  [3, 5],
];

describe('jours des preces', () => {
  test.each<[string, TestMajorHour, readonly (readonly number[])[]]>([
    ['Avent : mercredi et vendredi', temporal('Adv1'), WEDNESDAY_AND_FRIDAY],
    ['Carême', temporal('Quad2'), WEDNESDAY_AND_FRIDAY],
    ['Passion', temporal('Quad5'), WEDNESDAY_AND_FRIDAY],
    ['Septuagésime : non', temporal('Quadp2'), NEVER],
    ['un autre temps : non', temporal('Pent06'), NEVER],
    [
      '« Preces Feriales » dans la règle',
      temporal('Quadp3', { rule: 'Preces Feriales' }),
      WEDNESDAY_AND_FRIDAY,
    ],
    ['règle qui les omet', temporal('Pent06', { rule: 'Omit Preces' }), NEVER],
    ['Quatre-Temps de l’Avent : samedi aussi, à Laudes', temporal('Adv3'), EMBER_DAYS],
    ['Quatre-Temps du Carême', temporal('Quad1'), EMBER_DAYS],
    ['octave de la Pentecôte : jamais', temporal('Pasc7', { rule: 'Preces Feriales' }), NEVER],
    ['après l’Ascension : jamais', temporal('Pasc6', { rule: 'Preces Feriales' }), NEVER],
  ])('%s', (_name, input, expected) => {
    expect(listDays(input)).toEqual(expected);
  });

  describe('Quatre-Temps de septembre : nommés par un titre', () => {
    const title = { Rank: 'Feria Quarta Quattuor Temporum Septembris;;Ferial;;4.9' };
    const date = parseCivilDate('2026-09-16');

    test.each<[string, TestMajorHour]>([
      ['l’office', { own: title, day: { date } }],
      [
        'l’office commémoré',
        {
          day: { date, commemorated: { file: 'Tempora/093-3', side: 2 } },
          headers: officeSections('Tempora/093-3', title),
        },
      ],
      [
        'l’Écriture courante',
        { day: { date, scriptureFile: 'Tempora/093-3' }, headers: officeSections('Tempora/093-3', title) },
      ],
    ])('%s', (_name, input) => {
      expect(listDays(temporal('Pent16', input))).toEqual(EMBER_DAYS);
    });

    test('un titre avec un seul « t »', () => {
      const own = { Rank: 'Feria Quatuor Temporum;;Ferial;;4.9' };
      expect(listDays(temporal('Pent16', { own, day: { date } }))).toEqual(EMBER_DAYS);
    });

    test('hors de septembre, le titre ne suffit pas', () => {
      const day = { date: parseCivilDate('2026-10-14') };
      expect(listDays(temporal('Pent16', { own: title, day }))).toEqual(NEVER);
    });
  });
});

describe('offices sans preces', () => {
  const penitential = (day: TestMajorHour['day']) =>
    listDays(temporal('Quad2', day === undefined ? {} : { day }));

  test('un saint, même un mercredi de Carême', () => {
    expect(penitential({ file: 'Sancti/03-07' })).toEqual(NEVER);
  });

  test('rang ancien double, ou titre vide que DO compte double ; semi-double et férie en ont', () => {
    expect(penitential({ title: 'Officium fictum Duplex' })).toEqual(NEVER);
    expect(penitential({ title: '' })).toEqual(NEVER);
    expect(penitential({ title: 'Dominica ficta Semiduplex' })).toEqual(WEDNESDAY_AND_FRIDAY);
    expect(penitential({ title: 'Feria ficta Ferial' })).toEqual(WEDNESDAY_AND_FRIDAY);
  });
});

describe('texte et règles', () => {
  const headers = officeSections('Psalterium/Special/Major Special', {
    'Preces feriales Laudes': '$Kyrie\n$Preces feriales Laudes\n',
    'Preces feriales Vespera': '$Kyrie\n$Preces feriales Vespera\n',
  });

  test.each([
    ['lauds', '$Kyrie\n$Preces feriales Laudes'],
    ['vespers', '$Kyrie\n$Preces feriales Vespera'],
  ] as const)('%s : le texte de l’heure', (hour, text) => {
    const context = createTestMajorHour(temporal('Adv1', { hour, headers, day: { dayOfWeek: 3 } }));
    expect(readFerialPreces(context, hour)).toMatchObject({ text });
    expect(listMajorRules(context)).toEqual([`${hour}.ferial-preces`]);
  });

  test('pas dites : rien, et la règle le dit', () => {
    const context = createTestMajorHour(temporal('Adv1', { headers, day: { dayOfWeek: 2 } }));
    expect(readFerialPreces(context, 'lauds')).toBeNull();
    expect(listMajorRules(context)).toEqual(['lauds.without-preces']);
  });
});
