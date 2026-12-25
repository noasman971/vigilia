// Quels psaumes et quelles antiennes disent Laudes et Vêpres (docs/office.md, 4.2) : chaque branche, sans base.
import { describe, expect, test } from 'vitest';
import type { MajorHour } from '../../../src/office/lauds-vespers/major-hour-context.ts';
import { selectMajorHourPsalmody } from '../../../src/office/lauds-vespers/major-hour-psalmody.ts';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import type { PsalmAntiphon } from '../../../src/office/office-types.ts';
import { officeSections } from '../../support/office-texts.ts';
import {
  buildAntiphons,
  createTestMajorHour,
  listMajorRules,
  listMajorSteps,
  TEST_COMMON_FILE,
  type TestMajorHour,
} from '../../support/major-hours.ts';

const SUNDAY_RULE = 'Psalmi Dominica';
const OWN = buildAntiphons('Propria');
const COMMON = buildAntiphons('Communis');

const readAntiphon = (antiphon: PsalmAntiphon) =>
  antiphon.kind === 'said' ? antiphon.text : `<${antiphon.kind === 'none' ? antiphon.reason : 'absence'}>`;

/** Antiennes, psaumes de chaque ligne, règles notées. */
function readPsalmody(input: TestMajorHour) {
  const context = createTestMajorHour(input);
  const lines = selectMajorHourPsalmody(context, input.hour ?? 'lauds');
  if ('kind' in lines) throw new Error(`Tableau absent : ${lines.section}.`);
  return {
    antiphons: lines.map(({ antiphon }) => readAntiphon(antiphon)),
    psalms: lines.map(({ psalms }) => psalms.map(({ number }) => number).join(';')),
    sources: lines.map(
      ({ psalmSources }) => psalmSources.map(({ file, section }) => `${file}:${section}`)[0],
    ),
    rules: listMajorRules(context),
    steps: listMajorSteps(context),
  };
}

/** Première antienne et premier psaume : ils disent d'où viennent les deux listes. */
function readFirst(input: TestMajorHour): string {
  const { antiphons, psalms } = readPsalmody(input);
  return `${antiphons[0]} ${psalms[0]}`;
}

/** Dernier psaume. */
const readFifth = (input: TestMajorHour) => readPsalmody(input).psalms[4];

const vespers = (input: TestMajorHour): TestMajorHour => ({ hour: 'vespers', ...input });

describe('psautier : antiennes et psaumes du jour civil', () => {
  test('Laudes, premier schéma', () => {
    const { antiphons, psalms, sources, rules } = readPsalmody({});
    expect(antiphons).toEqual([1, 2, 3, 4, 5].map((line) => `Laudes1 ${line} * ficta.`));
    expect(psalms).toEqual(['21', '22', '23', '24', '25']);
    expect(new Set(sources)).toEqual(new Set(['Psalterium/Psalmi/Psalmi major:Day2 Laudes1']));
    expect(rules).toEqual(['lauds.psalter-psalms', 'lauds.psalter-antiphons']);
  });

  test('Laudes, second schéma (n. 197)', () => {
    const { psalms, rules } = readPsalmody({ laudsScheme: 2 });
    expect(psalms).toEqual(['121', '122', '123', '124', '125']);
    expect(rules).toEqual(['lauds.second-scheme-psalms', 'lauds.psalter-antiphons']);
  });

  test('Vêpres : le schéma de Laudes n’y change rien ; le samedi soir, celles du samedi', () => {
    expect(readFirst(vespers({ laudsScheme: 2 }))).toBe('Vespera 1 * ficta. 221');
    expect(readFirst(vespers({ day: { dayOfWeek: 6, side: 1 } }))).toBe('Vespera 1 * ficta. 261');
    for (const laudsScheme of [1, 2] as const) {
      const { rules } = readPsalmody(vespers({ laudsScheme }));
      expect(rules).toEqual(['vespers.psalter-psalms', 'vespers.psalter-antiphons']);
    }
  });

  test('chaque antienne et chaque psaume disent leur ligne', () => {
    const lines = selectMajorHourPsalmody(createTestMajorHour(), 'lauds');
    if ('kind' in lines) throw new Error('Tableau absent.');
    expect(lines.map(({ psalmSources }) => psalmSources[0]?.lines)).toEqual(
      [1, 2, 3, 4, 5].map((n) => [n, n]),
    );
  });

  test('tableau absent : une absence', () => {
    const context = createTestMajorHour({ day: { dayOfWeek: 0 }, laudsScheme: 2 });
    const { office } = context;
    const missing = { ...context, office: { ...office, dayOfWeek: 9 as 0 } };
    expect(selectMajorHourPsalmody(missing, 'lauds')).toEqual({
      kind: 'absence',
      file: 'Psalterium/Psalmi/Psalmi major',
      section: 'Day9 Laudes2',
    });
  });
});

describe('antiennes de l’office et de son commun', () => {
  test.each<[string, TestMajorHour, string]>([
    [
      'celles de l’office, sur les psaumes de la férie',
      { own: { 'Ant Laudes': OWN } },
      'Propria 1 * ficta. 21',
    ],
    [
      'celles du commun « ex »',
      { common: { type: 'ex', sections: { 'Ant Laudes': COMMON } } },
      'Communis 1 * ficta. 21',
    ],
    [
      'jamais celles du commun « vide »',
      { common: { type: 'vide', sections: { 'Ant Laudes': COMMON } } },
      'Laudes1 1 * ficta. 21',
    ],
    [
      'l’office avant son commun',
      { own: { 'Ant Laudes': OWN }, common: { type: 'ex', sections: { 'Ant Laudes': COMMON } } },
      'Propria 1 * ficta. 21',
    ],
    [
      'section que ses conditions vident : le psautier',
      { own: { 'Ant Laudes': '' } },
      'Laudes1 1 * ficta. 21',
    ],
  ])('%s', (_name, input, expected) => {
    expect(readFirst(input)).toBe(expected);
  });

  test('règles notées', () => {
    expect(readPsalmody({ own: { 'Ant Laudes': OWN } }).rules).toEqual([
      'lauds.psalter-psalms',
      'lauds.proper-antiphons',
    ]);
    const common = { type: 'ex', sections: { 'Ant Vespera': COMMON } } as const;
    expect(readPsalmody(vespers({ common })).rules).toEqual([
      'vespers.psalter-psalms',
      'vespers.common-antiphons',
    ]);
  });

  describe('secondes Vêpres : `[Ant Vespera 3]`', () => {
    const own = { 'Ant Vespera': OWN, 'Ant Vespera 3': buildAntiphons('Secundae') };
    const common = { type: 'ex', sections: { 'Ant Vespera 3': COMMON, 'Ant Vespera': 'Alia.' } } as const;

    test('d’abord celles-là, dans l’office', () => {
      expect(readFirst(vespers({ own }))).toBe('Secundae 1 * ficta. 221');
    });
    test('aux premières Vêpres, jamais', () => {
      expect(readFirst(vespers({ own, day: { side: 1 } }))).toBe('Propria 1 * ficta. 221');
    });
    test('sinon dans le commun', () => {
      expect(readFirst(vespers({ common }))).toBe('Communis 1 * ficta. 221');
    });
    test('`[Ant Vespera]` de l’office passe avant `[Ant Vespera 3]` du commun', () => {
      expect(readFirst(vespers({ common, own: { 'Ant Vespera': OWN } }))).toBe('Propria 1 * ficta. 221');
    });
  });

  test('moins d’antiennes que de lignes : le psaume reste, sans antienne', () => {
    const { antiphons, psalms } = readPsalmody({ own: { 'Ant Laudes': 'Una * ficta.\n\nTertia ficta.' } });
    expect(antiphons).toEqual(['Una * ficta.', '<office>', 'Tertia ficta.', '<office>', '<office>']);
    expect(psalms).toEqual(['21', '22', '23', '24', '25']);
  });
});

describe('psaumes écrits avec les antiennes', () => {
  const written = [1, 2, 3, 4, 5].map((n) => `Propria ${n}.;;${80 + n}`).join('\n');

  test('ils remplacent ceux du tableau, plusieurs à la fois au besoin', () => {
    const { psalms, sources, rules } = readPsalmody({
      own: { 'Ant Laudes': written.replace(';;82', ';;82;83') },
    });
    expect(psalms).toEqual(['81', '82;83', '83', '84', '85']);
    expect(sources[0]).toBe('Sancti/07-07:Ant Laudes');
    expect(rules).toEqual(['lauds.own-psalms', 'lauds.proper-antiphons']);
  });

  test('une ligne sans numéro garde celui du tableau', () => {
    const { psalms, rules } = readPsalmody({ own: { 'Ant Laudes': written.replace(';;83', '') } });
    expect(psalms).toEqual(['81', '82', '23', '84', '85']);
    expect(rules).toEqual(['lauds.psalter-psalms', 'lauds.some-own-psalms', 'lauds.proper-antiphons']);
  });

  test('Laudes du Samedi saint : un seul cantique à l’office, le reste du second schéma ; les deux règles', () => {
    const own = { 'Ant Laudes': OWN.replace('Propria 4 * ficta.', 'Propria 4 * ficta.;;222') };
    const { psalms, rules } = readPsalmody({ own, laudsScheme: 2 });
    expect(psalms).toEqual(['121', '122', '123', '222', '125']);
    expect(rules).toEqual(['lauds.second-scheme-psalms', 'lauds.some-own-psalms', 'lauds.proper-antiphons']);
  });

  test('moins de lignes que le tableau : ce qui reste vient de lui, et la règle le dit', () => {
    const own = { 'Ant Laudes': 'Una.;;81\nAltera.;;82' };
    const { psalms, rules } = readPsalmody({ own });
    expect(psalms).toEqual(['81', '82', '23', '24', '25']);
    expect(rules).toEqual(['lauds.psalter-psalms', 'lauds.some-own-psalms', 'lauds.proper-antiphons']);
  });

  test('cinquième psaume donné par la règle : ni de l’office, ni du tableau', () => {
    const rule = 'Psalm5 Vespera=116';
    const readRules = (antiphons: string) =>
      readPsalmody(vespers({ rule, own: { 'Ant Vespera': antiphons } })).rules;
    // Quatre psaumes à l'office, le cinquième à la règle : aucun du tableau.
    expect(readRules(written.replace(';;85', ''))).toEqual([
      'vespers.own-psalms',
      'vespers.fifth-psalm',
      'vespers.proper-antiphons',
    ]);
    // Celui que la cinquième antienne porte ne se dit pas : les quatre autres sont du tableau.
    expect(readRules(`${OWN};;147`)).toEqual([
      'vespers.psalter-psalms',
      'vespers.fifth-psalm',
      'vespers.proper-antiphons',
    ]);
  });

  test('après « ;; », ce qui n’est pas un numéro n’est pas un psaume', () => {
    expect(readFifth({ own: { 'Ant Laudes': written.replace(';;85', ';;ficta') } })).toBe('25');
  });

  test('liste illisible : une erreur, jamais un psaume deviné', () => {
    const own = { 'Ant Laudes': written.replace(';;81', ';;81,ficta') };
    expect(() => readPsalmody({ own })).toThrow('Liste de psaumes illisible : « 81,ficta ».');
  });
});

describe('« Psalmi Dominica » (n. 167, 168)', () => {
  const own = { 'Ant Laudes': OWN, 'Ant Vespera': OWN };

  test('psaumes du dimanche, premier schéma, sous les antiennes de l’office', () => {
    const { psalms, rules } = readPsalmody({ own, rule: SUNDAY_RULE, laudsScheme: 2 });
    expect(psalms).toEqual(['1', '2', '3', '4', '5']);
    expect(rules).toEqual(['lauds.sunday-psalms', 'lauds.proper-antiphons']);
    expect(readFirst(vespers({ own, rule: SUNDAY_RULE }))).toBe('Propria 1 * ficta. 201');
  });

  test('un psaume écrit plus loin que la première antienne remplace celui du dimanche', () => {
    const { psalms, rules } = readPsalmody({
      rule: SUNDAY_RULE,
      own: { 'Ant Laudes': `${OWN};;90` },
    });
    expect(psalms).toEqual(['1', '2', '3', '4', '90']);
    expect(rules).toEqual(['lauds.sunday-psalms', 'lauds.some-own-psalms', 'lauds.proper-antiphons']);
  });

  test('le mot vaut aussi dans la règle du commun, même « vide »', () => {
    const common = { type: 'vide', sections: { Rule: SUNDAY_RULE } } as const;
    expect(readFirst({ own, common })).toBe('Propria 1 * ficta. 1');
  });

  test.each<[string, TestMajorHour, string]>([
    ['sans antiennes à lui, la férie', { rule: SUNDAY_RULE }, 'Laudes1 1 * ficta. 21'],
    [
      'première antienne avec ses psaumes : ni le dimanche, ni la férie',
      { rule: SUNDAY_RULE, own: { 'Ant Laudes': `Una.;;90\nAltera.` } },
      'Una. 90',
    ],
  ])('%s', (_name, input, expected) => {
    expect(readFirst(input)).toBe(expected);
  });

  test('première antienne avec ses psaumes : les autres lignes gardent la férie', () => {
    const { psalms } = readPsalmody({ rule: SUNDAY_RULE, own: { 'Ant Laudes': 'Una.;;90\nAltera.' } });
    expect(psalms).toEqual(['90', '22', '23', '24', '25']);
  });
});

describe('Laudes du 17 au 23 décembre', () => {
  const ON_FRIDAY = { file: 'Tempora/Adv3-5', week: 'Adv3', dayOfWeek: 5 } as const;
  const readOn = (date: string, input: TestMajorHour = {}) =>
    readFirst({ laudsScheme: 2, ...input, day: { ...ON_FRIDAY, date: parseCivilDate(date), ...input.day } });

  test('antiennes de la férie, psaumes du schéma', () => {
    const { antiphons, rules } = readPsalmody({
      day: { ...ON_FRIDAY, date: parseCivilDate('2026-12-18') },
      laudsScheme: 2,
    });
    expect(antiphons).toEqual([1, 2, 3, 4, 5].map((line) => `Adventus 5 ${line} * ficta.`));
    expect(rules).toEqual(['lauds.second-scheme-psalms', 'lauds.late-advent-antiphons']);
  });

  test.each<[string, string]>([
    ['2026-12-16', 'Laudes2 1 * ficta. 151'],
    ['2026-12-17', 'Adventus 5 1 * ficta. 151'],
    ['2026-12-23', 'Adventus 5 1 * ficta. 151'],
    ['2026-12-24', 'Laudes2 1 * ficta. 151'],
    ['2026-11-18', 'Laudes2 1 * ficta. 151'],
  ])('%s', (date, expected) => {
    expect(readOn(date)).toBe(expected);
  });

  test('ni le dimanche, ni à Vêpres', () => {
    expect(readOn('2026-12-20', { day: { dayOfWeek: 0 } })).toBe('Laudes2 1 * ficta. 101');
    expect(readOn('2026-12-18', { hour: 'vespers' })).toBe('Vespera 1 * ficta. 251');
  });

  test('un office qui a ses antiennes les garde ; « Psalmi Dominica » ne change pas celles de la férie', () => {
    expect(readOn('2026-12-21', { own: { 'Ant Laudes': OWN } })).toBe('Propria 1 * ficta. 151');
    expect(readOn('2026-12-21', { rule: SUNDAY_RULE })).toBe('Adventus 5 1 * ficta. 151');
  });
});

describe('cinquième psaume des Vêpres', () => {
  const own = { 'Ant Vespera': OWN };
  const common = (rule: string) => ({
    type: 'ex' as const,
    sections: { 'Ant Vespera': COMMON, Rule: rule },
  });
  const FIRST = { side: 1 } as const;

  test.each<[string, TestMajorHour, string]>([
    ['sans règle, celui du tableau', { own }, '225'],
    ['« Psalm5 Vespera », aux premières Vêpres', { own, day: FIRST, rule: 'Psalm5 Vespera=116' }, '116'],
    ['« Psalm5 Vespera », aux secondes aussi', { own, rule: 'Psalm5 Vespera=116' }, '116'],
    [
      '« Psalm5 Vespera3 » d’abord, aux secondes',
      { own, rule: 'Psalm5 Vespera=116\nPsalm5 Vespera3=138' },
      '138',
    ],
    [
      '« Psalm5 Vespera3 », jamais aux premières',
      { own, day: FIRST, rule: 'Psalm5 Vespera=116\nPsalm5 Vespera3=138' },
      '116',
    ],
    [
      '« Psalm5 Vespera3 » seul, aux premières : le tableau',
      { own, day: FIRST, rule: 'Psalm5 Vespera3=138' },
      '225',
    ],
    ['celui du commun, quand ses antiennes se disent', { common: common('Psalm5 Vespera=115') }, '115'],
    [
      'jamais celui du commun sous les antiennes de l’office',
      { own, common: common('Psalm5 Vespera=115') },
      '225',
    ],
    [
      '« Psalm5 Vespera3 » du commun avant « Psalm5 Vespera » de l’office',
      { rule: 'Psalm5 Vespera=116', common: common('Psalm5 Vespera3=138') },
      '138',
    ],
    ['l’office avant le commun', { rule: 'Psalm5 Vespera=116', common: common('Psalm5 Vespera=115') }, '116'],
    ['« no Psalm5 »', { rule: 'no Psalm5', common: common('Psalm5 Vespera=115') }, '225'],
    [
      '« no Psalm5 » du commun : sans effet',
      { rule: 'Psalm5 Vespera=116', common: common('no Psalm5') },
      '116',
    ],
    [
      'il l’emporte sur celui que l’antienne porte',
      { own: { 'Ant Vespera': `${buildAntiphons('Propria')};;147` }, rule: 'Psalm5 Vespera=116' },
      '116',
    ],
    ['sans antiennes à l’office, la règle est sans effet', { rule: 'Psalm5 Vespera=116' }, '225'],
  ])('%s', (_name, input, expected) => {
    expect(readFifth(vespers(input))).toBe(expected);
  });

  test('jamais à Laudes', () => {
    expect(readFifth({ own: { 'Ant Laudes': OWN }, rule: 'Psalm5 Vespera=116' })).toBe('25');
  });

  test('sa source est la [Rule] qui le dit, celle de l’office ou du commun ; la règle notée aussi', () => {
    const fromOffice = readPsalmody(vespers({ own, rule: 'Psalm5 Vespera=116' }));
    expect(fromOffice.sources[4]).toBe('Sancti/07-07:Rule');
    expect(fromOffice.rules).toEqual([
      'vespers.psalter-psalms',
      'vespers.fifth-psalm',
      'vespers.proper-antiphons',
    ]);
    const fromCommon = readPsalmody(vespers({ common: common('Psalm5 Vespera=115') }));
    expect(fromCommon.sources[4]).toBe(`${TEST_COMMON_FILE}:Rule`);
    expect(fromCommon.rules).toEqual([
      'vespers.psalter-psalms',
      'vespers.common-fifth-psalm',
      'vespers.common-antiphons',
    ]);
  });
});

describe('le « commun » de Divinum Officium est parfois une fête : l’explication ne la dit pas « commun »', () => {
  const read = (hour: MajorHour, file: string) => {
    const antiphons = hour === 'lauds' ? 'Ant Laudes' : 'Ant Vespera';
    const sections = { [antiphons]: COMMON, Rule: 'Psalm5 Vespera=115' };
    return readPsalmody({ hour, common: { type: 'ex', file, sections } }).steps.slice(1);
  };

  test('un commun : la phrase le nomme', () => {
    const file = 'Commune/C2p';
    expect(read('lauds', file)).toEqual([['lauds.common-antiphons', { file }]]);
    expect(read('vespers', file)).toEqual([
      ['vespers.common-fifth-psalm', { number: 115, file }],
      ['vespers.common-antiphons', { file }],
    ]);
  });

  test.each(['Tempora/Pasc0-0', 'Sancti/01-06'])(
    'une fête (%s) : « que l’office de ce jour reprend »',
    (file) => {
      expect(read('lauds', file)).toEqual([['lauds.cited-office-antiphons', { file }]]);
      expect(read('vespers', file)).toEqual([
        ['vespers.cited-office-fifth-psalm', { number: 115, file }],
        ['vespers.cited-office-antiphons', { file }],
      ]);
    },
  );

  test('antiennes trouvées plus loin, dans le commun de cette fête : c’est lui que la phrase nomme', () => {
    const context = createTestMajorHour({
      common: { type: 'ex', file: 'Sancti/01-06', sections: { Rank: 'Festum;;Duplex;;6;;ex C4' } },
      headers: officeSections('Commune/C4', { 'Ant Laudes': COMMON }),
    });
    selectMajorHourPsalmody(context, 'lauds');
    expect(listMajorSteps(context).at(-1)).toEqual(['lauds.common-antiphons', { file: 'Commune/C4' }]);
  });
});

describe('temps pascal', () => {
  const PASCHAL = { week: 'Pasc3', title: 'Feria ficta' } as const;
  const SINGLE = ['Allelúja, * ficta, allelúja.', '<season>', '<season>', '<season>', '<season>'];
  const readAntiphons = (input: TestMajorHour) =>
    readPsalmody({ ...input, day: { ...PASCHAL, ...input.day } }).antiphons;

  test.each<[MajorHour, string]>([
    ['lauds', 'lauds.paschal-antiphon'],
    ['vespers', 'vespers.paschal-antiphon'],
  ])('sans antiennes à l’office : un seul « Allelúja » (%s)', (hour, rule) => {
    const { antiphons, psalms, rules } = readPsalmody({ hour, day: PASCHAL });
    expect(antiphons).toEqual(SINGLE);
    expect(psalms).toHaveLength(5);
    expect(rules).toContain(rule);
    expect(rules.filter((id) => id.endsWith('-antiphons'))).toEqual([]);
  });

  test('de même sous un commun « vide »', () => {
    const common = { type: 'vide', sections: { 'Ant Laudes': COMMON } } as const;
    expect(readAntiphons({ common })).toEqual(SINGLE);
  });

  test('antiennes de l’office ou du commun « ex » : toutes, avec leur « Allelúja »', () => {
    const complete = (name: string) => [1, 2, 3, 4, 5].map((line) => `${name} ${line} * ficta, allelúja.`);
    expect(readAntiphons({ own: { 'Ant Laudes': OWN } })).toEqual(complete('Propria'));
    const common = { type: 'ex', sections: { 'Ant Laudes': COMMON } } as const;
    expect(readAntiphons({ common })).toEqual(complete('Communis'));
  });

  test('samedi de la Vierge : toujours un seul, même avec des antiennes à lui', () => {
    const commune = { type: 'vide', file: 'Commune/C10Pasc' };
    expect(readAntiphons({ own: { 'Ant Laudes': OWN }, day: { commune } })).toEqual(SINGLE);
  });

  test('DO ne regarde que `[Ant Vespera]` : un office qui n’a que `[Ant Vespera 3]` dit « Allelúja »', () => {
    expect(readAntiphons({ hour: 'vespers', own: { 'Ant Vespera 3': OWN } })).toEqual(SINGLE);
  });

  test('Petit Office : jamais', () => {
    expect(readAntiphons({ day: { votive: 'C12' } })[1]).toBe('Laudes1 2 * ficta.');
  });

  test('tableau pascal absent : une absence, puis les psaumes', () => {
    const headers = officeSections('Psalterium/Psalmi/Psalmi minor', { Pasch: '' });
    expect(readAntiphons({ headers })[0]).toBe('<absence>');
  });
});
