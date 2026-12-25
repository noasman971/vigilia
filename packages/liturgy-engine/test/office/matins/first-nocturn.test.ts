// Écriture que la [Rule] demande au Ier nocturne (docs/office.md, 5.5 ; CR n. 212, 213, 217), sans base : Noël, « tempora »,
// « scriptura1960 », leçons du Carême ou des Quatre-Temps, livre d'un apôtre. Textes de remplissage.
import { describe, expect, test } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { buildTestLessons, createTestMatins, showLessons, type TestMatins } from '../../support/matins.ts';
import { listRules } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const NINE = '9 lectiones';
const SCRIPTURE = 'Tempora/Pent06-2';
const PROPER = buildTestLessons(TEST_OFFICE_FILE, 'Propria', [1, 2, 3, 4]);
/** Le même office, sans répons propres : ceux qu'il a passent avant tous les autres. */
const LESSONS_ONLY = buildTestLessons(TEST_OFFICE_FILE, 'Propria', [1, 2, 3, 4], []);
const WEEKDAY = buildTestLessons(SCRIPTURE, 'Feria', [1, 2, 3]);

const readAll = (input: TestMatins, count: 3 | 9 = 3) => {
  const context = createTestMatins(input);
  return { lessons: showLessons(context, count), rules: listRules(context) };
};
const read = (input: TestMatins, count: 3 | 9 = 3) => readAll(input, count).lessons;

describe('Noël : « Lectio1 TempNat », « Lectio1 OctNat »', () => {
  const headers = [
    ...LESSONS_ONLY,
    ...buildTestLessons('Sancti/12-25', 'Nativitas', [1, 2, 3]),
    ...['28', '29', '01', '05'].flatMap((day) =>
      buildTestLessons(`Tempora/Nat${day}`, `Dies ${day}`, [1, 2, 3]),
    ),
  ];
  const first = (date: string, rule = 'Lectio1 TempNat') =>
    read({ day: { date: parseCivilDate(date) }, rank: 6, rule: `${NINE}\n${rule}`, headers }, 9).slice(0, 3);

  test.each([
    ['2026-12-28', 'Nativitas'],
    ['2026-12-29', 'Dies 29'],
    ['2026-01-01', 'Dies 01'],
    ['2026-01-05', 'Dies 05'],
  ])('%s : les leçons et les répons de « %s », à la place de ceux de l’office', (date, name) => {
    expect(first(date)).toEqual(
      [1, 2, 3].map((n) => `${name} lectio ${n}. / ${name} ${n}${n === 3 ? '+' : ''}`),
    );
    expect(first(date, 'Lectio1 OctNat')).toEqual(first(date));
  });

  test('dimanche dans l’octave : le 1er répons est de Noël ; la 2e leçon réunie garde le 3e que l’office écrit', () => {
    const file = 'Tempora/Nat1-0';
    const day = {
      file,
      title: 'Dominica Infra Octavam ficta Semiduplex',
      date: parseCivilDate('2024-12-29'),
      dayOfWeek: 0,
      week: 'Nat29',
    } as const;
    const own = buildTestLessons(file, 'Dominica', [7], [1, 3]);
    expect(readAll({ day, rank: 5, rule: 'Lectio1 OctNat', headers: [...headers, ...own] })).toMatchObject({
      lessons: [
        'Dies 29 lectio 1. / Dies 29 1',
        'Dies 29 lectio 2. & Dies 29 lectio 3. / Dominica 3+',
        'Dominica lectio 7. / Te Deum',
      ],
      rules: expect.arrayContaining(['matins.lessons-of-christmas']) as string[],
    });
  });

  test('Noël passe avant « tempora »', () => {
    expect(first('2026-12-29', 'Lectio1 TempNat\nLectio1 tempora')[0]).toBe('Dies 29 lectio 1. / Dies 29 1');
  });
});

describe('« Lectio1 tempora » : l’Écriture du jour et ses répons, malgré des leçons propres', () => {
  const input = { rank: 5, rule: `${NINE}\nLectio1 tempora` } as const;

  test('les trois leçons et leurs répons', () => {
    const headers = [...LESSONS_ONLY, ...WEEKDAY];
    const { lessons, rules } = readAll({ ...input, day: { scriptureFile: SCRIPTURE }, headers }, 9);
    expect(lessons.slice(0, 4)).toEqual([
      'Feria lectio 1. / Feria 1',
      'Feria lectio 2. / Feria 2',
      'Feria lectio 3. / Feria 3+',
      'Propria lectio 4. / <Responsory4>',
    ]);
    expect(rules).toContain('matins.lessons-of-scripture');
  });

  test('sans Écriture ce jour-là, celles de l’office', () => {
    const { lessons, rules } = readAll({ ...input, headers: PROPER }, 9);
    expect(lessons[0]).toBe('Propria lectio 1. / Propria 1');
    expect(rules).not.toContain('matins.lessons-of-scripture');
  });
});

describe('« scriptura1960 » : l’Écriture du jour, IIIe classe', () => {
  const input = { day: { scriptureFile: SCRIPTURE }, rule: 'scriptura1960' } as const;

  test('les leçons du jour ; les répons de l’office s’il en a', () => {
    expect(read({ ...input, headers: [...PROPER, ...WEEKDAY] })).toEqual([
      'Feria lectio 1. / Propria 1',
      'Feria lectio 2. & Feria lectio 3. / Propria 3+',
      'Propria lectio 4. / Te Deum',
    ]);
  });

  test('un office du temps garde aussi les siens : la règle ne prend que les leçons', () => {
    const file = 'Tempora/Pent07-3';
    const headers = [...buildTestLessons(file, 'Tempus', [1, 2, 3]), ...WEEKDAY];
    const day = { file, title: 'Feria ficta', scriptureFile: SCRIPTURE };
    expect(read({ ...input, day, rank: 1, headers })[0]).toBe('Feria lectio 1. / Tempus 1');
  });

  test('sinon les répons du jour, avant ceux du commun', () => {
    const headers = [...LESSONS_ONLY, ...buildTestLessons('Commune/C4', 'Communis', [1, 2, 3]), ...WEEKDAY];
    const day = { ...input.day, commune: { type: 'vide', file: 'Commune/C4' } } as const;
    const { lessons, rules } = readAll({ ...input, day, headers });
    expect(lessons.slice(0, 2)).toEqual([
      'Feria lectio 1. / Feria 1',
      'Feria lectio 2. & Feria lectio 3. / Feria 3+',
    ]);
    expect(rules).toContain('matins.responsories-of-weekday');
  });
});

describe('leçons qui ne valent qu’en un temps : « Lectio1 Quad », « Lectio1 QT »', () => {
  const headers = [...LESSONS_ONLY, ...WEEKDAY, ...buildTestLessons('Commune/C4', 'Communis', [1, 2, 3])];
  const first = (rule: string, day: TestMatins['day'] = {}) =>
    read({
      day: { commune: { type: 'vide', file: 'Commune/C4' }, scriptureFile: SCRIPTURE, ...day },
      rule: `${rule}\nin 1 Nocturno Lectiones ex Commune in 1 loco`,
      headers,
    })[0];

  test('« Quad » : en Carême, celles de l’office ; ailleurs l’Écriture du jour, sans la ligne du commun', () => {
    expect(first('Lectio1 Quad', { week: 'Quad2' })).toBe('Propria lectio 1. / Communis 1');
    for (const week of ['Pasc1', 'Quadp3']) {
      expect(first('Lectio1 Quad', { week })).toBe('Feria lectio 1. / Feria 1');
    }
  });

  test('« QT » : seulement si les Quatre-Temps sont commémorés', () => {
    const file = 'Tempora/Adv3-3';
    const ember = officeSections(file, { Rank: 'Feria IV Quattuor Temporum ficta;;Feria;;2' });
    const commemorated = { file, side: 2 } as const;
    const withEmber = (extra: typeof ember) =>
      read({
        day: { scriptureFile: SCRIPTURE, commemorated },
        rule: 'Lectio1 QT',
        headers: [...LESSONS_ONLY, ...WEEKDAY, ...extra],
      })[0];
    expect(withEmber(ember)).toBe('Propria lectio 1. / <Responsory1>');
    expect(withEmber([])).toBe('Feria lectio 1. / Feria 1');
  });

  test('sans ce mot, les leçons de l’office valent toujours', () => {
    expect(first('')).toBe('Propria lectio 1. / Communis 1');
  });
});

describe('fête d’un apôtre : « StJamesRule= »', () => {
  const read11May = (
    reference: string,
    title = 'Ss. Philippi et Jacobi ficta Duplex',
    rule = 'StJamesRule=Jas',
  ) => {
    const scripture = [
      ...officeSections(SCRIPTURE, {
        Lectio1: `Feria 1.\n!${reference} 1:1`,
        Lectio2: 'Feria 2.',
        Lectio3: 'Feria 3.',
      }),
      ...buildTestLessons(SCRIPTURE, 'Feria', [], [1, 2, 3]),
    ];
    const day = { title, week: 'Pasc4', scriptureFile: SCRIPTURE } as const;
    return readAll({ day, rank: 5, rule: `${NINE}\n${rule}`, headers: [...PROPER, ...scripture] }, 9);
  };

  test('l’Écriture du jour, si elle est de lui, passe avant ses leçons ; ses répons restent', () => {
    const { lessons, rules } = read11May('Jas');
    expect(lessons.slice(0, 3)).toEqual([
      'Feria 1. !Jas 1:1 / Propria 1',
      'Feria 2. / Propria 2',
      'Feria 3. / Propria 3+',
    ]);
    expect(rules).toContain('matins.scripture-of-apostle');
  });

  test('sans répons à elle, elle garde ceux de son commun : seules les leçons viennent du jour', () => {
    const headers = [
      ...LESSONS_ONLY,
      ...officeSections(SCRIPTURE, { Lectio1: 'Feria 1.\n!Jas 1:1' }),
      ...buildTestLessons(SCRIPTURE, 'Feria', [], [1]),
      ...buildTestLessons('Commune/C1p', 'Communis', [], [1]),
    ];
    const day = {
      title: 'Ss. Philippi et Jacobi ficta Duplex',
      commune: { type: 'ex', file: 'Commune/C1p' },
      scriptureFile: SCRIPTURE,
    } as const;
    expect(read({ day, rank: 5, rule: `${NINE}\nStJamesRule=Jas`, headers }, 9)[0]).toBe(
      'Feria 1. !Jas 1:1 / Communis 1',
    );
  });

  test.each([
    ['un autre livre', '1 Pet', undefined, undefined],
    ['un autre office', 'Jas', 'S. Ficti Duplex', undefined],
    ['une règle sans ce mot', 'Jas', undefined, ''],
  ])('%s : les leçons de la fête', (_, reference, title, rule) => {
    const { lessons, rules } = read11May(reference, title, rule);
    expect(lessons[0]).toBe('Propria lectio 1. / Propria 1');
    expect(rules).not.toContain('matins.scripture-of-apostle');
  });

  test('l’un ou l’autre de plusieurs livres', () => {
    const { lessons } = read11May('Apo', 'S. Joannis ficta Duplex', 'StJamesRule=Joannes|Apo');
    expect(lessons[0]).toBe('Feria 1. !Apo 1:1 / Propria 1');
  });
});
