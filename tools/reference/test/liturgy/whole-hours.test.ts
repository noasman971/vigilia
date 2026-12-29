// Heures entières face à l'oracle des heures (« liturgie:heures »), sans la base : gabarit et textes de remplissage. Une
// heure égale, et chaque sorte de différence : ligne changée, étiquette, texte affiché seul, partie pas assemblée,
// heure vide, jour absent. L'office vient de l'oracle, sauf dans « office choisi par le moteur ». Puis les options et le
// code de sortie de la commande.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createMemoryCalendarData, createMemoryTextLookup } from '@vigilia/content-reader';
import { createPart, type HourProviders } from '@vigilia/liturgy-engine';
import { readWholeHoursOptions } from '../../src/liturgy/hours-command.ts';
import { displayHour, displayOracleHour } from '../../src/liturgy/hours-display.ts';
import type { OracleHour, OracleHourSection } from '../../src/liturgy/hours-line.ts';
import { openHoursOracle } from '../../src/liturgy/hours-outputs.ts';
import {
  DEFAULT_HOURS_OUTPUT_DIRECTORY,
  DEFAULT_HOURS_REPORT_DIRECTORY,
  DEFAULT_LITTLE_OFFICE_OUTPUT_DIRECTORY,
} from '../../src/liturgy/hours-paths.ts';
import {
  compareWholeHour,
  createHourOpener,
  createLittleOfficeOpener,
  createWholeHoursComparison,
  describeWholeHours,
  listWholeHoursProblems,
  runWholeHoursComparison,
} from '../../src/liturgy/whole-hours.ts';
import { resolveRepositoryPath } from '../../src/paths.ts';
import {
  createHour,
  createHourContent,
  createHourState,
  createMonth,
  FAKE_COMMIT,
  FAKE_SCRIPTS,
  writeMonth,
} from './hours-fixtures.ts';

const MONTH = '2026-02';
const RANGE = { first: MONTH, last: MONTH };

/** Gabarit réduit de Complies : deux titres que l'assembleur remplit seul. */
const createBase = (template: readonly string[]) => {
  const texts = [
    {
      domain: 'horas',
      file: 'Ordinarium/Completorium',
      section: '__preamble',
      text: template.join('\n'),
    },
  ] as const;
  const base = { data: createMemoryCalendarData({ texts }), texts: createMemoryTextLookup(texts) };
  return createHourOpener(base, 'oracle');
};
const FROM_ORACLE = createBase([
  '',
  '#Incipit',
  'V. Initium fictum.',
  '',
  '#Conclusio',
  'V. Finis fictus.',
  '',
]);

const createSection = (label: string, line: string): OracleHourSection => ({
  label,
  comment: null,
  script: line,
  display: `${label}\n${line}`,
  calls: [],
});

/** Complies de DO, telles que le gabarit les donne. */
const createCompline = (overrides: Partial<OracleHour> = {}): OracleHour =>
  createHour({
    hour: 'Completorium',
    state: createHourState({ side: 3 }),
    commemorations: null,
    content: createHourContent(),
    sections: [
      createSection('Incipit', 'V. Initium fictum.'),
      createSection('Conclusio', 'V. Finis fictus.'),
    ],
    ...overrides,
  });

const listDifferences = (hour: OracleHour, open = FROM_ORACLE) =>
  compareWholeHour(hour, open).differences.map(({ what }) => what);

describe('compareWholeHour', () => {
  test('heure égale : chaque section l’est, aucune différence', () => {
    expect(compareWholeHour(createCompline(), FROM_ORACLE)).toEqual({
      isOfficeCompared: false,
      sections: [
        { label: 'Incipit', status: 'identical' },
        { label: 'Conclusio', status: 'identical' },
      ],
      differences: [],
    });
  });

  test('ligne changée : la section et le texte affiché, avec leurs deux valeurs', () => {
    const { sections } = createCompline();
    const hour = createCompline({ sections: [sections[0]!, createSection('Conclusio', 'V. Alius finis.')] });
    expect(compareWholeHour(hour, FROM_ORACLE).differences).toEqual([
      {
        date: '2026-02-03',
        hour: 'Completorium',
        what: 'section Conclusio',
        reference: '#Conclusio\nV. Alius finis.\n',
        engine: '#Conclusio\nV. Finis fictus.\n',
      },
      expect.objectContaining({ what: 'texte affiché' }),
    ]);
  });

  test('étiquette absente : une différence de l’heure, pas des sections', () => {
    const { sections } = createCompline();
    const hour = createCompline({ sections: sections.slice(0, 1) });
    expect(listDifferences(hour)).toEqual(['étiquettes', 'texte affiché']);
  });

  test('mêmes lignes, autre affichage : le texte affiché seul', () => {
    const [first, last] = createCompline().sections;
    const hour = createCompline({ sections: [first!, { ...last!, display: 'Conclusio\nV. Finis alius.' }] });
    expect(listDifferences(hour)).toEqual(['texte affiché']);
  });

  test('partie que personne n’écrit : « pas assemblée », jamais égale', () => {
    // « Preces Feriales » n'est à aucun gabarit de Complies : aucun lot ne la fournit.
    const open = createBase(['', '#Preces Feriales', '']);
    const { sections, differences } = compareWholeHour(
      createCompline({ sections: [createSection('Preces Feriales', 'V. Preces fictæ.')] }),
      open,
    );
    expect(sections).toEqual([{ label: 'Preces Feriales', status: 'not-assembled' }]);
    expect(differences[0]).toMatchObject({ what: 'section Preces Feriales', engine: null });
  });

  test('fournisseurs donnés : la même partie, écrite par eux, est assemblée et égale', () => {
    const base = createBase(['', '#Preces Feriales', '']);
    const hour = createCompline({ sections: [createSection('Preces Feriales', 'V. Preces fictæ.')] });
    const items = [{ kind: 'script', text: 'V. Preces fictæ.', sources: [] }] as const;
    const providers: HourProviders = {
      compline: { 'Preces Feriales': () => ({ parts: [createPart('preces', items)] }) },
    };
    expect(compareWholeHour(hour, base, providers)).toEqual({
      isOfficeCompared: false,
      sections: [{ label: 'Preces Feriales', status: 'identical' }],
      differences: [],
    });
  });

  test('heure vide des deux côtés : une différence, pas une preuve', () => {
    const empty = { ...createSection('Incipit', ''), script: null, display: null };
    expect(listDifferences(createCompline({ sections: [empty] }), createBase(['', '#Incipit', '']))).toEqual([
      'texte affiché',
    ]);
  });
});

describe('office choisi par le moteur', () => {
  // Mardi 3 février 2026, veille d'une fête de Ire classe qui écrit ses Complies en entier.
  const rank = (file: string, text: string) => ({ domain: 'horas', file, section: 'Rank', text }) as const;
  const special = (file: string, text: string) =>
    ({ domain: 'horas', file, section: 'Special Completorium', text }) as const;
  const texts = [
    { domain: 'horas', file: 'Ordinarium/Completorium', section: '__preamble', text: '#Incipit' } as const,
    rank('Tempora/Epi4-2', 'Feria;;Feria;;1'),
    rank('Tempora/Epi4-3', 'Feria;;Feria;;1'),
    rank('Sancti/02-04', 'S. Ficti;;Duplex I classis;;6'),
    special('Sancti/02-04', 'V. Cras fictum.'),
    special('Sancti/99-01', 'V. Alius officii.'),
  ];
  const fixedEntries = [
    { monthDay: '02-04', position: 0, file: 'Sancti/02-04', title: 'Titulus', rank: '6', sourceId: 'test' },
  ];
  const base = {
    data: createMemoryCalendarData({ texts, fixedEntries }),
    texts: createMemoryTextLookup(texts),
  };
  const said = (line: string) => {
    const section = { ...createSection('', line), display: line };
    const state = createHourState({ side: 1, winner: 'Sancti/99-01.txt' });
    return createCompline({ isSpecial: true, sections: [section], state });
  };

  test('de l’oracle, seules la date et l’heure sont lues', () => {
    const open = createHourOpener(base, 'engine');
    expect(open(said('')).office).toMatchObject({ file: 'Sancti/02-04', side: 1, dayOfWeek: 2 });
    expect(listDifferences(said('V. Cras fictum.'), open)).toEqual([]);
    expect(listDifferences(said('V. Alius officii.'), open)).toEqual(['section ', 'texte affiché']);
  });

  test('pris dans l’oracle : le sien, quel que soit le calendrier', () => {
    const open = createHourOpener(base, 'oracle');
    expect(open(said('')).office.file).toBe('Sancti/99-01');
    expect(listDifferences(said('V. Alius officii.'), open)).toEqual([]);
    expect(listDifferences(said('V. Cras fictum.'), open)).toEqual(['section ', 'texte affiché']);
  });
});

describe('Petit Office', () => {
  // Mardi 3 février 2026, après la Septuagésime ; son formulaire réduit à ses en-têtes et à ses Complies, écrites en entier, avec un titre.
  const section = (file: string, name: string, text: string) =>
    ({ domain: 'horas', file, section: name, text }) as const;
  const texts = [
    section('Ordinarium/Completorium', '__preamble', '#Incipit'),
    section('Tempora/Epi4-2', 'Rank', 'Feria;;Feria;;1'),
    section('Tempora/Epi4-3', 'Rank', 'Feria;;Feria;;1'),
    section('Commune/C11', 'Rank', 'Fictum;;Duplex;;1'),
    section('Commune/C12Q', 'Rank', 'Parvum fictum;;Simplex;;1;;ex C11'),
    section('Commune/C12Q', 'Rule', 'ex C11;\nno Te Deum'),
    section('Commune/C12Q', 'Special Completorium', 'V. Initium fictum.\n#Hymnus\nV. Hymnus fictus.'),
  ];
  const base = { data: createMemoryCalendarData({ texts }), texts: createMemoryTextLookup(texts) };
  const open = createLittleOfficeOpener(base);
  const { week, side } = open(createCompline()).office;
  const STATE = {
    winner: 'Commune/C12Q.txt',
    rank: '1',
    commune: 'Commune/C11.txt',
    week,
    side,
    dayOfWeek: 2,
    // DO rend le Te Deum à toute heure ; il ne se dit qu'à Matines.
    rule: ['ex C11;', 'Feria Te Deum'],
  };
  const createLittleCompline = (state: Parameters<typeof createHourState>[0] = {}, title = 'Hymnus') =>
    createCompline({
      isSpecial: true,
      state: createHourState({ ...STATE, ...state }),
      sections: [
        { ...createSection('', 'V. Initium fictum.'), display: 'V. Initium fictum.' },
        createSection(title, 'V. Hymnus fictus.'),
      ],
    });

  test('égal : l’office choisi est comparé, et les titres de l’heure écrite en entier sont des étiquettes', () => {
    expect(compareWholeHour(createLittleCompline(), open)).toEqual({
      isOfficeCompared: true,
      sections: [
        { label: '', status: 'identical' },
        { label: 'Hymnus', status: 'identical' },
      ],
      differences: [],
    });
    expect(listDifferences(createLittleCompline({}, 'Psalmi'), open)).toEqual([
      'étiquettes',
      'texte affiché',
    ]);
  });

  test.each([
    ['formulaire', { winner: 'Commune/C12N.txt' }],
    ['rang', { rank: '2' }],
    ['côté', { side: side === 1 ? 3 : 1 }],
    ['commun', { commune: 'Commune/C10.txt' }],
    ['commun', { communeType: 'vide' }],
    ['semaine', { week: 'Adv1' }],
    ['férie', { dayOfWeek: 3 }],
    ['schéma de Laudes', { laudesScheme: 2 }],
    ['règle', { rule: ['ex C11;', 'Votive nocturn', 'no Te Deum'] }],
  ])('autre valeur, une différence : %s', (name, state) => {
    expect(listDifferences(createLittleCompline(state), open)).toEqual([`office, ${name}`]);
  });

  test('compté : autant d’offices comparés que d’heures, dit au rapport', () => {
    const comparison = createWholeHoursComparison(open, ['Completorium']);
    comparison.add(createLittleCompline());
    const result = comparison.finish();
    expect(result.countsByHour.get('Completorium')).toMatchObject({ hours: 1, officeHours: 1 });
    expect(describeWholeHours(result)[0]).toContain('(office choisi, étiquettes, lignes, texte affiché)');
  });
});

describe('heure écrite en entier : ses titres', () => {
  const said = 'V. Textus fictus.';
  const sections = [createSection('Psalmi', said)];

  test('affichés des deux côtés ; ceux du gabarit, d’aucun', () => {
    const list = (key: string) =>
      displayHour({
        parts: [{ key, title: 'Psalmi', blocks: [{ title: null, items: [{ kind: 'text', text: said }] }] }],
      } as unknown as Parameters<typeof displayHour>[0]);
    expect([list('special'), displayOracleHour({ sections, isSpecial: true })]).toEqual([
      'PsalmiV.Textusfictus.',
      'PsalmiV.Textusfictus.',
    ]);
    expect([list('psalmody'), displayOracleHour({ sections, isSpecial: false })]).toEqual([
      'V.Textusfictus.',
      'V.Textusfictus.',
    ]);
  });
});

describe('plage', () => {
  let directory = '';
  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), 'vigilia-heures-'));
    const hours = createMonth(MONTH, (hour) =>
      hour.hour === 'Completorium' ? createCompline({ date: hour.date }) : hour,
    );
    writeMonth(directory, MONTH, hours);
  });
  afterAll(() => rmSync(directory, { recursive: true, force: true }));

  test('Complies de chaque jour ; les heures qu’on ne demande pas sont passées', () => {
    const oracle = openHoursOracle(directory, { pinnedCommit: FAKE_COMMIT, scripts: FAKE_SCRIPTS }, RANGE);
    const comparison = runWholeHoursComparison([{ oracle, range: RANGE }], FROM_ORACLE, ['Completorium']);
    expect(listWholeHoursProblems(comparison, [RANGE])).toEqual([]);
    expect(describeWholeHours(comparison)).toEqual([
      "Completorium : 28 heures égales sur 28 (étiquettes, lignes, texte affiché), dont 0 écrites en entier par l'office.",
      '- Incipit : 28 identiques.',
      '- Conclusio : 28 identiques.',
    ]);
  });

  test('jours absents et différences : autant de problèmes', () => {
    const comparison = createWholeHoursComparison(FROM_ORACLE, ['Completorium']);
    comparison.add(createCompline());
    comparison.add(createCompline({ date: '2026-02-04', sections: [] }));
    const result = comparison.finish();
    expect(result.countsByHour.get('Completorium')).toMatchObject({ hours: 2, identicalHours: 1 });
    expect(listWholeHoursProblems(result, [RANGE])).toEqual([
      'Completorium : 2 heures lues, 28 attendues.',
      '2026-02-04 Completorium, étiquettes.',
      '2026-02-04 Completorium, texte affiché.',
    ]);
  });
});

describe('commande', () => {
  test('options : office du moteur, plage du fichier et dossiers par défaut ; chemins depuis la racine du dépôt', () => {
    expect(readWholeHoursOptions([])).toEqual({
      votive: null,
      office: 'engine',
      ranges: null,
      hoursOracle: DEFAULT_HOURS_OUTPUT_DIRECTORY,
      base: null,
      output: DEFAULT_HOURS_REPORT_DIRECTORY,
    });
    const range = ['--from', '2020', '--to', '2050'];
    const args = [...range, '--office', 'oracle', '--hours-oracle', 'x', '--base', 'y', '--output', 'z'];
    expect(readWholeHoursOptions(args)).toEqual({
      votive: null,
      office: 'oracle',
      ranges: [{ first: '2020-01', last: '2050-12' }],
      hoursOracle: resolveRepositoryPath('x'),
      base: resolveRepositoryPath('y'),
      output: resolveRepositoryPath('z'),
    });
    expect(() => readWholeHoursOptions(['--check'])).toThrow(/Usage : npm run liturgie:heures/u);
    expect(() => readWholeHoursOptions(['--office', 'moteur'])).toThrow(/engine ou oracle attendu/u);
  });

  test('Petit Office : ses trois années et son dossier par défaut ; l’office vient toujours du moteur', () => {
    const years = ['2028', '2035', '2038'].map((year) => ({ first: `${year}-01`, last: `${year}-12` }));
    expect(readWholeHoursOptions(['--votive', 'C12'])).toMatchObject({
      votive: 'C12',
      office: 'engine',
      ranges: years,
      hoursOracle: DEFAULT_LITTLE_OFFICE_OUTPUT_DIRECTORY,
    });
    expect(readWholeHoursOptions(['--votive', 'C12', '--from', MONTH]).ranges).toEqual([RANGE]);
    expect(() => readWholeHoursOptions(['--votive', 'C9'])).toThrow(/C12 attendu/u);
    expect(() => readWholeHoursOptions(['--votive', 'C12', '--office', 'oracle'])).toThrow(/ne va pas avec/u);
  });

  test('oracle absent : code 2, avec la commande à lancer', () => {
    const command = fileURLToPath(new URL('../../src/compare-whole-hours.ts', import.meta.url));
    const flags = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];
    const args = ['--from', MONTH, '--hours-oracle', join(tmpdir(), 'vigilia-heures-absentes')];
    const run = (given: readonly string[]) =>
      spawnSync(process.execPath, [...flags, command, ...args, ...given], { encoding: 'utf8' });
    for (const [given, passFlags] of [
      [[], '--hours'],
      [['--votive', 'C12'], '--hours --votive C12'],
    ] as const) {
      const { status, stderr } = run(given);
      expect(status).toBe(2);
      expect(stderr).toContain(`npm run liturgie:oracle -- ${passFlags} --from 2026-02 --to 2026-02`);
    }
  }, 60_000);
});
