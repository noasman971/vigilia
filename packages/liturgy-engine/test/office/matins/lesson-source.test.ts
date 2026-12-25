// D'où viennent les leçons de Matines (docs/office.md, 5.5 ; CR n. 211-225), sans base. Chaque ligne attendue : la leçon,
// puis son répons (« + » : avec « Glória Patri ») ou « Te Deum ». Textes de remplissage.
import { describe, expect, test } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { buildTestLessons, createTestMatins, showLessons, type TestMatins } from '../../support/matins.ts';
import { listRules } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const NINE = '9 lectiones';
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const SCRIPTURE = 'Tempora/Pent06-2';

const commune = (file: string, type: 'ex' | 'vide' = 'ex') => ({ type, file }) as const;
const PROPER = buildTestLessons(TEST_OFFICE_FILE, 'Propria', ALL);
const COMMON = buildTestLessons('Commune/C4', 'Communis', ALL);
const WEEKDAY = buildTestLessons(SCRIPTURE, 'Feria', [1, 2, 3]);

const read = (input: TestMatins, count: 3 | 9 = 3) => {
  const context = createTestMatins(input);
  const lessons = showLessons(context, count);
  return {
    lessons,
    rules: listRules(context).filter((id) => !id.includes('respons') && /lesson|homily|joined/.test(id)),
  };
};

describe('trois nocturnes (n. 217-219)', () => {
  const day = { commune: commune('Commune/C4'), scriptureFile: SCRIPTURE };

  test('l’office d’abord, à ses propres rangs', () => {
    const { lessons, rules } = read({ day, rank: 6, rule: NINE, headers: [...PROPER, ...COMMON] }, 9);
    expect(lessons).toEqual([
      ...ALL.slice(0, 8).map((n) => `Propria lectio ${n}. / Propria ${n}${[3, 6, 8].includes(n) ? '+' : ''}`),
      'Propria lectio 9. / Te Deum',
    ]);
    expect(rules).toEqual(['matins.lessons-of-office', ...Array(2).fill('matins.lessons-of-office')]);
  });

  test('une leçon qui manque vient du commun, une par une ; elle garde le répons de l’office', () => {
    const headers = [...buildTestLessons(TEST_OFFICE_FILE, 'Propria', [4], [4, 5]), ...COMMON];
    const { lessons } = read({ day, rank: 6, rule: NINE, headers }, 9);
    expect(lessons.slice(3, 6)).toEqual([
      'Propria lectio 4. / Propria 4',
      'Communis lectio 5. / Propria 5',
      'Communis lectio 6. / Communis 6+',
    ]);
  });

  test('Ier nocturne : le commun « ex » passe avant l’Écriture du jour, au-dessus d’une IIIe classe', () => {
    const headers = [...COMMON, ...WEEKDAY];
    const first = (input: TestMatins) => read({ headers, rule: NINE, ...input }, 9).lessons[0];
    expect(first({ day, rank: 6 })).toBe('Communis lectio 1. / Communis 1');
    expect(first({ day, rank: 5 })).toBe('Communis lectio 1. / Communis 1');
    // « vide » : le commun ne sert qu'à défaut de l'Écriture.
    const vide = { ...day, commune: commune('Commune/C4', 'vide') };
    expect(first({ day: vide, rank: 6 })).toBe('Feria lectio 1. / Feria 1');
    expect(first({ day: { ...vide, scriptureFile: null }, rank: 6 })).toBe('Communis lectio 1. / Communis 1');
  });

  test('commun « ex » : ses leçons aussi pour un simple de rang 1,5, pas pour une IIIe classe', () => {
    const headers = [...COMMON, ...WEEKDAY];
    const first = (rank: number) => read({ day, rank, headers }).lessons[0];
    expect(first(1.5)).toBe('Communis lectio 1. / Communis 1');
    expect(first(1.4)).toBe('Feria lectio 1. / Feria 1');
    expect(first(3)).toBe('Feria lectio 1. / Feria 1');
  });

  test('un office du temps ne prend pas les leçons d’un commun avant l’Écriture', () => {
    const input = { day: { ...day, file: 'Tempora/Pent06-1' }, rank: 6, headers: [...COMMON, ...WEEKDAY] };
    expect(read(input).lessons[0]).toBe('Feria lectio 1. / Feria 1');
  });

  test('l’Écriture ne donne que le Ier nocturne ; sans leçon ce jour-là, elle ne donne pas ses répons', () => {
    const vide = { ...day, commune: commune('Commune/C4', 'vide') };
    const fourth = [...COMMON, ...WEEKDAY, ...buildTestLessons(SCRIPTURE, 'Feria', [4])];
    expect(read({ day: vide, rank: 6, rule: NINE, headers: fourth }, 9).lessons[3]).toBe(
      'Communis lectio 4. / Communis 4',
    );
    const responsories = [...COMMON, ...buildTestLessons(SCRIPTURE, 'Feria', [], [1])];
    expect(read({ day: vide, rank: 6, rule: NINE, headers: responsories }, 9).lessons[0]).toBe(
      'Communis lectio 1. / Communis 1',
    );
  });

  test('une Écriture que ses conditions vident laisse la place au commun, et l’explication le dit', () => {
    const headers = [...COMMON, ...officeSections(SCRIPTURE, { Lectio1: '(rubrica tridentina)\nVetus.' })];
    const context = createTestMatins({
      day: { ...day, commune: commune('Commune/C4', 'vide') },
      rank: 6,
      rule: NINE,
      headers,
    });
    expect(showLessons(context, 9)[0]).toMatch(/^Communis lectio 1\./u);
    expect(listRules(context)).not.toContain('matins.lessons-of-scripture');
  });

  test('un commun pris au sanctoral n’est pas un commun de leçons : l’Écriture passe avant', () => {
    const headers = [...buildTestLessons('Sancti/08-15', 'Alia', ALL), ...WEEKDAY];
    const input = { day: { ...day, commune: commune('Sancti/08-15') }, rank: 6, rule: NINE, headers };
    expect(read(input, 9).lessons.slice(0, 4)).toEqual([
      'Feria lectio 1. / Feria 1',
      'Feria lectio 2. / Feria 2',
      'Feria lectio 3. / Feria 3+',
      'Alia lectio 4. / Alia 4',
    ]);
  });

  test('un office qui dépend d’un office du temps prend ses leçons, avec leurs répons', () => {
    const file = 'Tempora/Pasc6-0';
    const headers = [...buildTestLessons('Tempora/Pasc5-4', 'Ascensio', [1, 2, 3]), ...WEEKDAY];
    const input = { day: { file, commune: commune('Tempora/Pasc5-4'), scriptureFile: SCRIPTURE }, headers };
    expect(read({ ...input, rank: 5 }).lessons[0]).toBe('Ascensio lectio 1. / Ascensio 1');
    expect(read({ ...input, rank: 3 }).lessons[0]).toBe('Feria lectio 1. / Feria 1');
    const vide = { ...input.day, commune: commune('Tempora/Pasc5-4', 'vide') };
    expect(read({ ...input, day: vide, rank: 5 }).lessons[0]).toBe('Feria lectio 1. / Feria 1');
  });

  test('aucune source : l’absence se voit, leçon et répons', () => {
    const { lessons } = read({ day: { ...day, scriptureFile: null }, rank: 6, rule: NINE }, 9);
    expect(lessons[0]).toBe('<Lectio1> / <Responsory1>');
  });
});

describe('leçons qu’une ligne « in <n> Nocturno » prend à un commun (n. 217, 218)', () => {
  const day = { commune: commune('Commune/C4', 'vide'), scriptureFile: SCRIPTURE };
  const SERIES = officeSections('Commune/C8', {
    Lectio1: 'Simplex.',
    'Lectio1 in 2 loco': 'Secundo loco 1.',
    'Lectio2 in 2 loco': 'Secundo loco 2.',
    'Lectio3 in 2 loco': 'Secundo loco 3.',
  });
  const headers = [...COMMON, ...WEEKDAY, ...SERIES];

  test.each([
    ['le commun du jour', 'in 1 Nocturno Lectiones ex Commune in 1 loco', 'Communis lectio 1.'],
    ['un commun nommé, et sa série', 'in 1 Nocturno Lectiones ex C8 in 2 loco', 'Secundo loco 1.'],
    ['un commun nommé, sa section simple', 'in 1 Nocturno Lectiones ex C8 in 1 loco', 'Simplex.'],
    ['un autre nocturne : l’Écriture reste', 'in 3 Nocturno Lectiones ex C8 in 2 loco', 'Feria lectio 1.'],
    ['série absente : le commun du jour', 'in 1 Nocturno Lectiones ex C8 in 3 loco', 'Communis lectio 1.'],
  ])('%s', (_, line, expected) => {
    const { lessons } = read({ day, rank: 6, rule: `${NINE}\n${line}`, headers }, 9);
    expect(lessons[0]!.split(' / ')[0]).toBe(expected);
  });

  test('IIe nocturne : la série du commun, même quand la règle ôte au Ier ses leçons', () => {
    const series = officeSections('Commune/C4', { 'Lectio4 in 2 loco': 'Secundo loco 4.' });
    const rule = `${NINE}\nLectio1 Quad\nin 2 Nocturno Lectiones ex Commune in 2 loco`;
    const { lessons } = read({ day, rank: 6, rule, headers: [...headers, ...series] }, 9);
    expect(lessons[3]).toBe('Secundo loco 4. / Communis 4');
  });

  test('la leçon d’un commun nommé ne donne pas sa suite : l’ancien IIe nocturne reste celui de l’office', () => {
    const series = officeSections('Commune/C8', {
      'Lectio4 in 2 loco': 'Secundo loco 4.',
      Lectio5: 'Dedicatio 5.',
    });
    const own = officeSections(TEST_OFFICE_FILE, { Lectio5: 'Propria 5.' });
    const rule = 'in 2 Nocturno Lectiones ex C8 in 2 loco';
    const { lessons } = read({ day, rule, headers: [...headers, ...series, ...own] });
    expect(lessons[2]).toBe('Secundo loco 4. & Propria 5. / Te Deum');
  });

  test('fête de IIIe classe : la 2e réunit deux leçons de la même série ; les répons restent ceux du commun', () => {
    const { lessons } = read({ day, rule: 'in 1 Nocturno Lectiones ex C8 in 2 loco', headers });
    expect(lessons.slice(0, 2)).toEqual([
      'Secundo loco 1. / Communis 1',
      'Secundo loco 2. & Secundo loco 3. / Communis 3+',
    ]);
  });
});

describe('un seul nocturne', () => {
  test('férie : l’Écriture du jour, trois leçons et trois répons (n. 222b, 236)', () => {
    const day = { file: SCRIPTURE, title: 'Feria III ficta' };
    expect(read({ day, rank: 1, headers: WEEKDAY })).toEqual({
      lessons: ['Feria lectio 1. / Feria 1', 'Feria lectio 2. / Feria 2', 'Feria lectio 3. / Feria 3+'],
      rules: ['matins.lessons-of-office'],
    });
  });

  test('dimanche : l’Écriture en deux leçons, puis l’homélie (n. 220, 233)', () => {
    const day = { file: 'Tempora/Pent06-0', title: 'Dominica ficta Semiduplex', dayOfWeek: 0 } as const;
    const headers = buildTestLessons('Tempora/Pent06-0', 'Dominica', ALL);
    expect(read({ day, rank: 5, rule: NINE, headers })).toEqual({
      lessons: [
        'Dominica lectio 1. / Dominica 1',
        'Dominica lectio 2. & Dominica lectio 3. / Dominica 3+',
        'Dominica lectio 7. / Te Deum',
      ],
      rules: [
        'matins.lessons-of-office',
        'matins.second-lesson-joined',
        'matins.third-lesson-of-office',
        'matins.sunday-homily',
      ],
    });
  });

  test('IIIe classe : l’Écriture en deux leçons, puis la leçon abrégée du saint (n. 221, 234)', () => {
    const headers = [
      ...buildTestLessons(TEST_OFFICE_FILE, 'Propria', [4, 5, 6], []),
      ...officeSections(TEST_OFFICE_FILE, { Lectio94: 'Contracta.' }),
      ...WEEKDAY,
    ];
    const { lessons, rules } = read({ day: { scriptureFile: SCRIPTURE }, headers });
    expect(lessons).toEqual([
      'Feria lectio 1. / Feria 1',
      'Feria lectio 2. & Feria lectio 3. / Feria 3+',
      'Contracta. / Te Deum',
    ]);
    expect(rules).toContain('matins.abridged-lesson');
  });

  test.each([
    [
      'trois leçons réunies',
      { Lectio4: 'Quarta.', Lectio5: 'Quinta.', Lectio6: 'Sexta.' },
      'Quarta. & Quinta. & Sexta.',
    ],
    [
      'une leçon à référence n’est pas la suite',
      { Lectio4: 'Quarta.', Lectio5: '!Sermo 1\nQuinta.' },
      'Quarta.',
    ],
    ['une 5e qui manque est dite absente', { Lectio4: 'Quarta.', Lectio6: 'Sexta.' }, 'Quarta. & <Lectio5>'],
    [
      'une 6e qui manque est dite absente',
      { Lectio4: 'Quarta.', Lectio5: 'Quinta.' },
      'Quarta. & Quinta. & <Lectio6>',
    ],
    [
      'une 5e que ses conditions vident n’est pas absente',
      { Lectio4: 'Quarta.', Lectio5: '(rubrica tridentina)\nVetus.' },
      'Quarta.',
    ],
    ['sans leçon propre : la 4e du commun, seule', {}, 'Communis lectio 4.'],
  ])('IIIe classe sans leçon abrégée : %s (n. 221b)', (_, sections, expected) => {
    const headers = [...officeSections(TEST_OFFICE_FILE, sections), ...COMMON];
    const { lessons, rules } = read({ day: { commune: commune('Commune/C4', 'vide') }, headers });
    expect(lessons[2]).toBe(`${expected} / Te Deum`);
    // Une seule leçon n'en réunit pas plusieurs : la phrase ne le dit pas.
    expect(rules.includes('matins.second-nocturn-joined')).toBe(/\. & [^<]/u.test(expected));
  });

  test('offices de 1960 dont la 3e leçon tient dans la seule 4e : rien d’absent', () => {
    for (const file of ['Sancti/01-25r', 'Sancti/11-18r']) {
      const headers = officeSections(file, { Lectio4: 'Quarta.' });
      expect(read({ day: { file }, headers }).lessons[2], file).toBe('Quarta. / Te Deum');
    }
  });

  test('l’ancienne 3e leçon : réunie à la 2e, absente à sa place, ou que l’office n’a pas', () => {
    const readSecond = (file: string, sections: Readonly<Record<string, string>>) => {
      const others = { Lectio1: 'Prima.', Lectio94: 'Contracta.', Responsory3: 'R. Ficta.' };
      const headers = officeSections(file, { ...others, ...sections });
      const { lessons, rules } = read({ day: { file }, headers });
      return [
        lessons[1]!.replace(' / Ficta.+', ''),
        rules.find((id) => id.startsWith('matins.second-lesson')) ?? null,
      ];
    };
    const both = { Lectio2: 'Secunda.', Lectio3: 'Tertia.' };
    expect(readSecond(TEST_OFFICE_FILE, both)).toEqual(['Secunda. & Tertia.', 'matins.second-lesson-joined']);
    // La phrase « réunit les anciennes deuxième et troisième » n'est dite que si les deux sont lues.
    expect(readSecond(TEST_OFFICE_FILE, { Lectio2: 'Secunda.' })).toEqual(['Secunda. & <Lectio3>', null]);
    expect(readSecond(TEST_OFFICE_FILE, { Lectio3: 'Tertia.' })[0]).toBe('<Lectio2>');
    for (const file of ['Sancti/01-25r', 'Sancti/10-24']) {
      expect(readSecond(file, { Lectio2: 'Secunda.' }), file).toEqual([
        'Secunda.',
        'matins.second-lesson-alone',
      ]);
    }
  });

  test('férie à homélie commémorée : le commun remplace l’Écriture absente, sauf une vigile', () => {
    const readAll = (rank: string, reference = '!Matt 5:1-3', others = COMMON, rule = '') => {
      const file = 'Tempora/Quad1-2';
      const headers = [
        ...others,
        ...officeSections(file, {
          Rank: rank,
          Lectio1: `Homilia ficta.\n${reference}`,
          Responsory1: 'R. Homilia.',
        }),
      ];
      const day = {
        commune: commune('Commune/C4', 'vide'),
        commemorated: { file, side: 2 },
        scriptureFile: file,
      } as const;
      return read({ day, headers, rule }).lessons;
    };
    const first = (...input: Parameters<typeof readAll>) => readAll(...input)[0];
    expect(first('Feria ficta;;Feria;;2')).toBe('Communis lectio 1. / Communis 1');
    expect(first('In Vigilia ficta;;Feria;;2')).toBe('Homilia ficta. !Matt 5:1-3 / Homilia.');
    expect(first('Feria ficta;;Feria;;2', '!Gen 1:1-3')).toBe('Homilia ficta. !Gen 1:1-3 / Homilia.');
    // Un commun sans leçons : l'homélie reste.
    expect(first('Feria ficta;;Feria;;2', undefined, [])).toBe('Homilia ficta. !Matt 5:1-3 / Homilia.');
    // Une série que la règle nomme passe avant le commun simple.
    const series = [...COMMON, ...officeSections('Commune/C4', { 'Lectio1 in 2 loco': 'Secundo loco.' })];
    const rule = 'in 1 Nocturno Lectiones ex Commune in 2 loco';
    expect(first('Feria ficta;;Feria;;2', undefined, series, rule)).toBe('Secundo loco. / Communis 1');
    // Au Ier nocturne seulement : la vie du saint garde sa suite.
    const own = [...COMMON, ...officeSections(TEST_OFFICE_FILE, { Lectio5: 'Propria 5.' })];
    expect(readAll('Feria ficta;;Feria;;2', undefined, own)[2]).toBe(
      'Communis lectio 4. & Propria 5. / Te Deum',
    );
  });
});

describe('samedi de la Vierge : la leçon du mois (« Special Lectio 3 »)', () => {
  const day = {
    file: 'Commune/C10',
    title: 'Sanctæ Mariæ Sabbato',
    date: parseCivilDate('2026-07-04'),
    dayOfWeek: 6,
    commune: commune('Commune/C10', 'vide'),
    scriptureFile: SCRIPTURE,
  } as const;
  const headers = [
    ...WEEKDAY,
    ...buildTestLessons('Commune/C10', 'Virgo', [], [1, 2, 3]),
    ...officeSections('Commune/C10', { 'Lectio M07': 'Mensis Julii.', 'Lectio M08': 'Mensis Augusti.' }),
  ];

  test('deux leçons de l’Écriture, la seconde réunie, puis celle du mois', () => {
    const { lessons, rules } = read({ day, rank: 1.3, headers, communeRule: 'Special Lectio 3' });
    expect(lessons).toEqual([
      'Feria lectio 1. / Virgo 1',
      'Feria lectio 2. & Feria lectio 3. / Virgo 3+',
      'Mensis Julii. / Te Deum',
    ]);
    expect(rules).toContain('matins.lesson-of-month');
  });

  test('le mot ne se lit que dans la règle du commun', () => {
    const { lessons } = read({ day, rank: 1.3, headers, rule: 'Special Lectio 3' });
    expect(lessons[2]).toBe('Feria lectio 3. / Te Deum');
  });
});
