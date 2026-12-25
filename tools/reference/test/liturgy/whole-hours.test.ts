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
import type { OracleHour, OracleHourSection } from '../../src/liturgy/hours-line.ts';
import { openHoursOracle } from '../../src/liturgy/hours-outputs.ts';
import {
  DEFAULT_HOURS_OUTPUT_DIRECTORY,
  DEFAULT_HOURS_REPORT_DIRECTORY,
} from '../../src/liturgy/hours-paths.ts';
import {
  compareWholeHour,
  createHourOpener,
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
    const comparison = runWholeHoursComparison(oracle, RANGE, FROM_ORACLE, ['Completorium']);
    expect(listWholeHoursProblems(comparison, RANGE)).toEqual([]);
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
    expect(listWholeHoursProblems(result, RANGE)).toEqual([
      'Completorium : 2 heures lues, 28 attendues.',
      '2026-02-04 Completorium, étiquettes.',
      '2026-02-04 Completorium, texte affiché.',
    ]);
  });
});

describe('commande', () => {
  test('options : office du moteur, plage du fichier et dossiers par défaut ; chemins depuis la racine du dépôt', () => {
    expect(readWholeHoursOptions([])).toEqual({
      office: 'engine',
      range: null,
      hoursOracle: DEFAULT_HOURS_OUTPUT_DIRECTORY,
      base: null,
      output: DEFAULT_HOURS_REPORT_DIRECTORY,
    });
    const range = ['--from', '2020', '--to', '2050'];
    const args = [...range, '--office', 'oracle', '--hours-oracle', 'x', '--base', 'y', '--output', 'z'];
    expect(readWholeHoursOptions(args)).toEqual({
      office: 'oracle',
      range: { first: '2020-01', last: '2050-12' },
      hoursOracle: resolveRepositoryPath('x'),
      base: resolveRepositoryPath('y'),
      output: resolveRepositoryPath('z'),
    });
    expect(() => readWholeHoursOptions(['--check'])).toThrow(/Usage : npm run liturgie:heures/u);
    expect(() => readWholeHoursOptions(['--office', 'moteur'])).toThrow(/engine ou oracle attendu/u);
  });

  test('oracle absent : code 2, avec la commande à lancer', () => {
    const command = fileURLToPath(new URL('../../src/compare-whole-hours.ts', import.meta.url));
    const flags = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];
    const args = ['--from', MONTH, '--hours-oracle', join(tmpdir(), 'vigilia-heures-absentes')];
    const run = spawnSync(process.execPath, [...flags, command, ...args], { encoding: 'utf8' });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain('npm run liturgie:oracle -- --hours --from 2026-02 --to 2026-02');
  }, 60_000);
});
