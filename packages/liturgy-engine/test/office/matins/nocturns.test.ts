// Psaumes, antiennes et versets de Matines (docs/office.md, 5.3), sans base. Le verset du dimanche a son propre test :
// rubric-decisions/singleNocturnSundayVersicle.test.ts.
import { describe, expect, test } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { selectMatinsPsalmody } from '../../../src/office/matins/nocturns.ts';
import type { PsalmAssignment } from '../../../src/office/office-types.ts';
import {
  buildTestList,
  buildTestVersicle,
  createTestMatins,
  showNocturns,
  TEST_MATINS_PSALTER,
  type TestMatins,
} from '../../support/matins.ts';
import { listRules } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const NINE = '9 lectiones';

/** Nocturnes et règles notées. */
function read(input: TestMatins) {
  const context = createTestMatins(input);
  const found = selectMatinsPsalmody(context);
  if ('kind' in found) return { nocturns: `<${found.section}>`, rules: listRules(context) } as const;
  return { nocturns: showNocturns(found.nocturns), rules: listRules(context) } as const;
}

/** Verset du dernier nocturne, et règle qui l'a choisi. */
function readVersicle(input: TestMatins) {
  const { nocturns, rules } = read(input);
  const versicle = typeof nocturns === 'string' ? nocturns : nocturns.at(-1)!.versicle;
  return [versicle, ...rules.filter((id) => id.includes('versicle'))];
}

/** Les neuf psaumes d'une liste, un par antienne. */
const listNine = (name: string, day: number | string) =>
  [1, 2, 3].flatMap((nocturn) =>
    [1, 2, 3].map((psalm) => [`${name} ${nocturn}${psalm} * ficta.`, Number(`${day}${nocturn}${psalm}`)]),
  );

const FERIA = { file: 'Tempora/Pent06-2', title: 'Feria III ficta' } as const;
const OWN = officeSections(TEST_OFFICE_FILE, { 'Ant Matutinum': buildTestList('Propria', 9) });

describe('psaumes (n. 196, 197)', () => {
  test('férie : les neuf psaumes du jour de la semaine, un nocturne, le dernier verset de la liste', () => {
    expect(read({ day: FERIA, rank: 1 })).toEqual({
      nocturns: [{ psalms: listNine('Dies2', 2), versicle: 'V. Versus Dies2 3.' }],
      rules: ['matins.psalms-of-weekday', 'matins.one-nocturn', 'matins.last-versicle'],
    });
  });

  test('mercredi du second schéma : le psaume 49 en trois parts ; pas les autres jours, ni le 24 décembre', () => {
    const readFirst = (input: TestMatins) => {
      const { nocturns } = read(input);
      return typeof nocturns === 'string' ? nocturns : nocturns[0]!.psalms[0];
    };
    const wednesday = { ...FERIA, dayOfWeek: 3 } as const;
    expect(readFirst({ day: wednesday, laudsScheme: 2 })).toEqual(['Alter 11 * ficta.', 311]);
    expect(read({ day: wednesday, laudsScheme: 2 }).rules).toContain(
      'matins.psalms-of-penitential-wednesday',
    );
    expect(readFirst({ day: wednesday, laudsScheme: 1 })).toEqual(['Dies3 11 * ficta.', 311]);
    expect(readFirst({ day: FERIA, laudsScheme: 2 })).toEqual(['Dies2 11 * ficta.', 211]);
    expect(readFirst({ day: { ...wednesday, file: 'Sancti/12-24' }, laudsScheme: 2 })).toEqual([
      'Dies3 11 * ficta.',
      311,
    ]);
  });

  test('dimanche de l’Avent : ses antiennes ; en semaine, celles de la férie', () => {
    const advent = { file: 'Tempora/Adv2-0', week: 'Adv2' };
    const sunday = read({ day: { ...advent, dayOfWeek: 0 } });
    expect(sunday.nocturns).toMatchObject([{ psalms: listNine('Adventus', 0) }]);
    expect(sunday.rules).toContain('matins.psalms-of-advent-sunday');
    expect(read({ day: { ...advent, dayOfWeek: 1 } }).nocturns).toMatchObject([
      { psalms: listNine('Dies1', 1) },
    ]);
  });

  test('IIe classe : trois nocturnes, chacun avec son verset ; la liste de l’office remplace le psautier', () => {
    expect(read({ rank: 5, rule: NINE, headers: OWN })).toEqual({
      nocturns: [1, 2, 3].map((nocturn) => ({
        psalms: listNine('Propria', 9).slice((nocturn - 1) * 3, nocturn * 3),
        versicle: `V. Versus Propria ${nocturn}.`,
      })),
      rules: ['matins.psalms-of-office', 'matins.three-nocturns'],
    });
  });

  test('IIIe classe à antiennes propres : neuf psaumes et le troisième verset (VAR n. 40)', () => {
    expect(read({ headers: OWN, rule: NINE })).toEqual({
      nocturns: [{ psalms: listNine('Propria', 9), versicle: 'V. Versus Propria 3.' }],
      rules: ['matins.psalms-of-office', 'matins.one-nocturn', 'matins.last-versicle'],
    });
  });

  test('commun « ex » : sa liste ; commun « vide » : le psautier', () => {
    const headers = officeSections('Commune/C99', { 'Ant Matutinum': buildTestList('Communis', 8) });
    const readFrom = (type: string) =>
      read({ headers, day: { commune: { type, file: 'Commune/C99' } } }).rules[0];
    expect(readFrom('ex')).toBe('matins.psalms-of-office');
    expect(readFrom('vide')).toBe('matins.psalms-of-weekday');
  });

  test('liste sans versets : ceux de « Nocturn n Versum », ou une absence', () => {
    const bare = buildTestList('Propria', 9)
      .split('\n')
      .filter((line) => !/^[VR]\./.test(line))
      .join('\n');
    const headers = officeSections(TEST_OFFICE_FILE, {
      'Ant Matutinum': bare,
      'Nocturn 1 Versum': buildTestVersicle('proprius 1'),
      'Nocturn 2 Versum': buildTestVersicle('proprius 2'),
    });
    const { nocturns } = read({ rank: 5, rule: NINE, headers });
    expect(nocturns).toMatchObject([
      { versicle: 'V. Versus proprius 1.' },
      { versicle: 'V. Versus proprius 2.' },
      { versicle: '<Nocturn 3 Versum>' },
    ]);
    // Un seul verset dans la liste : il est au Ier nocturne, jamais redit aux autres.
    const single = [bare.split('\n').slice(0, 3), buildTestVersicle('unicus'), bare.split('\n').slice(3)];
    const listed = officeSections(TEST_OFFICE_FILE, { 'Ant Matutinum': single.flat().join('\n') });
    expect(read({ rank: 5, rule: NINE, headers: listed }).nocturns).toMatchObject([
      { versicle: 'V. Versus unicus.' },
      { versicle: '<Nocturn 2 Versum>' },
      { versicle: '<Nocturn 3 Versum>' },
    ]);
    // Le verset peut venir d'un commun que la liste ne suit pas (« vide »).
    const common = officeSections('Commune/C99', { 'Nocturn 3 Versum': buildTestVersicle('communis 3') });
    const day = { commune: { type: 'vide', file: 'Commune/C99' } };
    const withCommon = read({ rank: 5, rule: NINE, day, headers: [...headers, ...common] });
    expect(withCommon.nocturns).toMatchObject([{}, {}, { versicle: 'V. Versus communis 3.' }]);
  });

  test('octave de Pâques : trois psaumes, et leur verset (n. 163, 205)', () => {
    const list = `Pascha 11 * ficta.;;1\nPascha 12.;;2\nPascha 13.;;3\n${buildTestVersicle('Pascha')}`;
    const file = 'Tempora/Pasc0-1';
    const headers = officeSections(file, { 'Ant Matutinum': list });
    const { nocturns, rules } = read({ rank: 7, headers, day: { file, week: 'Pasc0', dayOfWeek: 1 } });
    expect(nocturns).toEqual([
      {
        psalms: [
          ['Pascha 11 * ficta, allelúja.', 1],
          ['Pascha 12, allelúja.', 2],
          ['Pascha 13, allelúja.', 3],
        ],
        versicle: 'V. Versus Pascha, allelúja.',
      },
    ]);
    expect(rules.filter((id) => id.startsWith('matins.'))).toEqual([
      'matins.psalms-of-office',
      'matins.three-psalms',
      'matins.last-versicle',
    ]);
  });

  test('un tableau absent, ou un psaume illisible : une absence, jamais un psaume en moins', () => {
    expect(read({ day: FERIA, psalter: [] }).nocturns).toBe('<Day2>');
    const headers = officeSections(TEST_OFFICE_FILE, { 'Ant Matutinum': 'Antiphona ficta.;;fictum' });
    expect(read({ headers }).nocturns).toBe('<Ant Matutinum>');
    const bare = officeSections(TEST_OFFICE_FILE, { 'Ant Matutinum': 'Antiphona sine psalmo.' });
    expect(read({ headers: bare }).nocturns).toBe('<Ant Matutinum>');
  });

  test('source : la ligne de la base, pour l’antienne et pour le psaume', () => {
    const found = selectMatinsPsalmody(createTestMatins({ day: FERIA }));
    if ('kind' in found) throw new Error('Tableau absent.');
    const second = found.nocturns[0]!.assignments[1]!;
    const source = { section: 'Day2', lines: [2, 2] };
    expect(second).toMatchObject({ antiphon: { sources: [source] }, psalmSources: [source] });
  });

  test('source d’une antienne à plusieurs psaumes : la ligne de chacun, pas la première seule', () => {
    const day = { file: 'Tempora/Pasc2-2', week: 'Pasc2' };
    const found = selectMatinsPsalmody(createTestMatins({ day }));
    if ('kind' in found) throw new Error('Tableau absent.');
    const [{ antiphon, psalms, psalmSources }, ...others] = found.nocturns[0]!.assignments as [
      PsalmAssignment,
    ];
    expect(others).toEqual([]);
    expect(psalms).toHaveLength(9);
    // Les lignes 4 et 5, 9 et 10, sont celles des versets.
    expect(psalmSources.map(({ section, lines }) => [section, lines?.[0]])).toEqual(
      [1, 2, 3, 6, 7, 8, 11, 12, 13].map((line) => ['Day2', line]),
    );
    expect(antiphon).toMatchObject({ kind: 'said', sources: [{ section: 'Alleluia' }] });
  });
});

describe('antienne que la règle remplace', () => {
  const headers = [
    ...OWN,
    ...officeSections(TEST_OFFICE_FILE, {
      'Ant Matutinum 11': 'Undecima * ficta.\n',
      'Ant Matutinum 12': 'Alia.',
    }),
  ];
  const readThird = (input: TestMatins) => {
    const { nocturns } = read({ rank: 6, headers, ...input });
    return typeof nocturns === 'string' ? nocturns : nocturns[2]!.psalms;
  };

  test('le numéro est celui de la ligne, versets compris', () => {
    expect(readThird({ rule: `${NINE}\nAnt Matutinum 11 special` })).toEqual([
      ['Propria 31 * ficta.', 931],
      ['Undecima * ficta.', 932],
      ['Propria 33 * ficta.', 933],
    ]);
  });

  test('au temps pascal, 12 ouvre le IIIe nocturne, et porte ses trois psaumes', () => {
    const rule = `${NINE}\nAnt Matutinum 12 special`;
    expect(readThird({ rule })).toMatchObject([{}, {}, ['Alia.', 933]]);
    expect(readThird({ rule, day: { week: 'Pasc1' } })).toEqual([['Alia, allelúja.', 931, 932, 933]]);
  });

  test('sans la section, son absence à sa place ; la règle n’est pas notée', () => {
    const rule = `${NINE}\nAnt Matutinum 11 special`;
    expect(readThird({ headers: OWN, rule })).toEqual([
      ['Propria 31 * ficta.', 931],
      ['<Ant Matutinum 11>', 932],
      ['Propria 33 * ficta.', 933],
    ]);
    expect(read({ rank: 6, headers: OWN, rule }).rules).not.toContain('matins.special-antiphon');
    expect(read({ rank: 6, headers, rule }).rules).toContain('matins.special-antiphon');
  });
});

describe('antiennes du temps pascal', () => {
  const ALLELUIA = 'Allelúja, * allelúja, allelúja.';
  const paschal = (day: TestMatins['day'], input: TestMatins = {}) => {
    const { nocturns, rules } = read({ ...input, day: { week: 'Pasc2', ...day } });
    const antiphons =
      typeof nocturns === 'string'
        ? nocturns
        : nocturns.map(({ psalms }) => psalms.map((group) => [group[0], group.length - 1]));
    return { antiphons, rule: rules.find((id) => id.startsWith('matins.paschal')) };
  };

  test('férie : « Allelúja » porte les neuf psaumes', () => {
    expect(paschal({ file: 'Tempora/Pasc2-2' })).toEqual({
      antiphons: [[[ALLELUIA, 9]]],
      rule: 'matins.paschal-alleluia-antiphon',
    });
  });

  test('trois nocturnes sans antiennes propres : « Allelúja » à chacun', () => {
    expect(paschal({}, { rank: 6, rule: NINE }).antiphons).toEqual([
      [[ALLELUIA, 3]],
      [[ALLELUIA, 3]],
      [[ALLELUIA, 3]],
    ]);
  });

  test('samedi de la Vierge : « Allelúja », malgré ses antiennes', () => {
    const file = 'Commune/C10';
    const headers = officeSections(file, { 'Ant Matutinum': buildTestList('Virgo', 7) });
    expect(paschal({ file, dayOfWeek: 6 }, { headers }).antiphons).toEqual([[[ALLELUIA, 9]]]);
  });

  test('fête à antiennes propres : la première de chaque nocturne', () => {
    const first = [1, 2, 3].map((nocturn) => [`Propria ${nocturn}1 * ficta, allelúja.`, 3]);
    expect(paschal({}, { headers: OWN, rank: 6, rule: NINE })).toEqual({
      antiphons: first.map((group) => [group]),
      rule: 'matins.paschal-first-antiphon',
    });
    // Un seul nocturne : les trois mêmes, à la suite.
    expect(paschal({}, { headers: OWN }).antiphons).toEqual([first]);
  });

  test('antiennes propres du temps (Ascension) : toutes', () => {
    const file = 'Tempora/Pasc5-4';
    const headers = officeSections(file, { 'Ant Matutinum': buildTestList('Ascensio', 6) });
    const found = paschal({ file, week: 'Pasc5', dayOfWeek: 4 }, { headers, rank: 6, rule: NINE });
    expect(found.antiphons).toHaveLength(3);
    expect((found.antiphons as unknown[][]).flat()).toHaveLength(9);
    expect(found.rule).toBeUndefined();
  });

  test('dimanche : une antienne pour les neuf psaumes ; une fête qui l’emporte garde les siennes', () => {
    const sunday = { file: 'Tempora/Pasc2-0', dayOfWeek: 0, title: 'Dominica II post Pascha' } as const;
    expect(paschal(sunday)).toEqual({
      antiphons: [[['Angelus * fictus, allelúja.', 9]]],
      rule: 'matins.paschal-sunday-antiphon',
    });
    const feast = paschal({ dayOfWeek: 0 }, { headers: OWN, rank: 6, rule: NINE });
    expect((feast.antiphons as unknown[][]).flat()).toHaveLength(9);
    // Dimanche après l'Ascension : comme en semaine.
    const afterAscension = { ...sunday, file: 'Tempora/Pasc6-0', week: 'Pasc6' };
    expect(paschal(afterAscension).antiphons).toEqual([[[ALLELUIA, 9]]]);
  });

  test('une antienne que la base n’a pas : une absence à sa place, au-dessus de ses psaumes', () => {
    const without = (section: string) => TEST_MATINS_PSALTER.filter((header) => header.section !== section);
    const sunday = { file: 'Tempora/Pasc2-0', dayOfWeek: 0, title: 'Dominica II post Pascha' } as const;
    expect(paschal(sunday, { psalter: without('Pasch0') })).toEqual({
      antiphons: [[['<Pasch0>', 9]]],
      rule: 'matins.paschal-sunday-antiphon',
    });
    // Sans le mot « Allelúja », rien ne peut être dit : pas « aucune antienne », que la règle voudrait.
    const wordless = { hasAlleluiaWord: false };
    expect(paschal({ file: 'Tempora/Pasc2-2' }, wordless)).toEqual({
      antiphons: [[['<Alleluia>', 9]]],
      rule: 'matins.paschal-alleluia-antiphon',
    });
    expect(paschal({}, { ...wordless, rank: 6, rule: NINE }).antiphons).toEqual(
      Array(3).fill([['<Alleluia>', 3]]),
    );
    const found = selectMatinsPsalmody(
      createTestMatins({ ...wordless, day: { file: 'Tempora/Pasc2-2', week: 'Pasc2' } }),
    );
    expect(found).toMatchObject({
      nocturns: [
        {
          assignments: [
            { antiphon: { kind: 'absence', file: 'Psalterium/Common/Prayers', section: 'Alleluia' } },
          ],
        },
      ],
    });
  });
});

describe('verset d’un nocturne unique, premier cas qui convient (n. 204)', () => {
  const temporal = (week: string, dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6) =>
    ({ file: `Tempora/${week}-${dayOfWeek}`, week, dayOfWeek }) as const;

  test('24 décembre : le sien, avant tout autre', () => {
    const day = { ...temporal('Adv4', 4), date: parseCivilDate('2026-12-24') };
    expect(readVersicle({ day })).toEqual(['V. Versus Nat24.', 'matins.versicle-of-christmas-eve']);
    const eve = { ...day, date: parseCivilDate('2026-12-23') };
    expect(readVersicle({ day: eve })).toEqual(['V. Versus Adv 1.', 'matins.versicle-of-season']);
  });

  test('temps pascal : au psautier, selon le jour ; puis à la fête de l’Ascension', () => {
    const rule = 'matins.versicle-of-paschaltide';
    expect(readVersicle({ day: temporal('Pasc2', 2) })).toEqual(['V. Versus Pasch 2, allelúja.', rule]);
    expect(readVersicle({ day: temporal('Pasc5', 3) })).toEqual(['V. Versus Pasch 3, allelúja.', rule]);
    const ascension = 'matins.versicle-of-ascensiontide';
    expect(readVersicle({ day: temporal('Pasc5', 5) })).toEqual(['V. Versus Asc 2, allelúja.', ascension]);
    expect(readVersicle({ day: temporal('Pasc6', 3) })).toEqual(['V. Versus Asc 3, allelúja.', ascension]);
    // Une fête à antiennes propres a le même.
    expect(readVersicle({ headers: OWN, day: { week: 'Pasc3', dayOfWeek: 1 } })).toEqual([
      'V. Versus Pasch 1, allelúja.',
      rule,
    ]);
  });

  test('Avent, Carême, Passion : à l’office du temps seul', () => {
    const rule = 'matins.versicle-of-season';
    expect(readVersicle({ day: temporal('Adv1', 2) })).toEqual(['V. Versus Adv 2.', rule]);
    expect(readVersicle({ day: temporal('Quad2', 4) })).toEqual(['V. Versus Quad 1.', rule]);
    expect(readVersicle({ day: temporal('Quad5', 6) })).toEqual(['V. Versus Quad5 3.', rule]);
    expect(readVersicle({ day: { week: 'Adv1' } })).toEqual(['V. Versus Dies2 3.', 'matins.last-versicle']);
    // La Septuagésime n'a pas de verset à elle.
    expect(readVersicle({ day: temporal('Quadp1', 2) })).toEqual([
      'V. Versus Dies2 3.',
      'matins.last-versicle',
    ]);
  });

  test('Noël et Épiphanie : à tout office, sauf antiennes propres', () => {
    const rule = 'matins.versicle-of-christmastide';
    const on = (date: string, week: string) => ({ week, date: parseCivilDate(date) });
    expect(readVersicle({ day: on('2026-01-05', 'Nat05') })).toEqual(['V. Versus Nat 2.', rule]);
    expect(readVersicle({ day: on('2026-01-09', 'Epi1') })).toEqual(['V. Versus Epi 2.', rule]);
    expect(readVersicle({ day: on('2026-01-09', 'Epi1'), headers: OWN })).toEqual([
      'V. Versus Propria 3.',
      'matins.last-versicle',
    ]);
  });

  test('trois nocturnes au psautier, de Noël à l’Épiphanie : le dernier en semaine, les trois le dimanche', () => {
    const readAll = (dayOfWeek: 0 | 2) => {
      const day = { week: 'Nat05', date: parseCivilDate('2026-01-05'), dayOfWeek } as const;
      const { nocturns } = read({ rank: 5, rule: NINE, day });
      return typeof nocturns === 'string' ? nocturns : nocturns.map(({ versicle }) => versicle);
    };
    expect(readAll(2)).toEqual(['V. Versus Dies2 1.', 'V. Versus Dies2 2.', 'V. Versus Nat 2.']);
    expect(readAll(0)).toEqual(['V. Versus Nat 1.', 'V. Versus Nat 2.', 'V. Versus Nat 3.']);
  });
});
