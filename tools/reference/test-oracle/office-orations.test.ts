// Oraison, mémoires, conclusion unique et litanies face à Divinum Officium (DO) (npm run test:oracle ; phase 5, lot L11).
//
// Les jours où une règle change quelque chose : apôtre joint, triduum, défunts, dimanches d'après l'Épiphanie dits en
// novembre, antiennes « O » d'une mémoire, mémoire écrite dans un office, litanies majeures et des Rogations ; et un
// jour hors de 2020-2050, la Chaire de S. Pierre en mémoire. La plage 2020-2050 se compare à la demande
// (`docs/office.md`, 8.4). La mémoire d'une vigile n'a aucun cas en 2020-2050 : la fonction de DO est appelée seule, sur
// les quatre vigiles qu'elle garde en 1960.
// Exige aussi la base publique (npm run contenu). Aucun texte n'est écrit ici.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import { HOUR_PROVIDERS, parseRuleLines, type HourContext } from '@vigilia/liturgy-engine';
import type { OracleHour, OracleHourName } from '../src/liturgy/hours-line.ts';
import { HOURS_ORACLE_SCRIPT_PATH } from '../src/liturgy/hours-paths.ts';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import { buildPerlEnvironment } from '../src/liturgy/run-oracle.ts';
import { createHourOpener, type HourOpener } from '../src/liturgy/whole-hours.ts';
import { useHoursOracle } from './support/hours-process.ts';
import { compareOrations, type OrationComparison } from './support/orations-comparison.ts';
import { COPY, ORACLE_TIMEOUT_MS, requirePerl } from './support/oracle-process.ts';

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
const runHours = useHoursOracle();

const MAJOR_HOURS: readonly OracleHourName[] = ['Laudes', 'Vespera'];

/** Périodes, dates comprises ; toutes les heures, sauf si le jour ne vaut que pour Laudes et Vêpres. */
const PERIODS: readonly (readonly [from: string, to: string, hours?: readonly OracleHourName[]])[] = [
  // S. Paul et S. Pierre : l'autre apôtre joint, avec et sans mémoire du Carême.
  ['2027-01-25', '2027-01-25'],
  ['2020-02-22', '2020-02-22', MAJOR_HOURS],
  ['2027-02-22', '2027-02-22'],
  ['2026-06-29', '2026-06-30'],
  // S. Pierre en mémoire, un dimanche d'avant le Carême : S. Paul est dans son oraison.
  ['2060-02-22', '2060-02-22', MAJOR_HOURS],
  // Nom du saint dans l'oraison propre d'une mémoire ; « allelúja » ajouté à un verset propre ; dimanche d'août.
  ['2026-07-23', '2026-07-23', MAJOR_HOURS],
  ['2035-04-02', '2035-04-02', MAJOR_HOURS],
  ['2027-08-14', '2027-08-14', MAJOR_HOURS],
  // Vendredi de la Passion : mémoire écrite dans l'office ; puis S. Joseph ce vendredi-là, la férie en mémoire.
  ['2026-03-27', '2026-03-27', MAJOR_HOURS],
  ['2027-03-19', '2027-03-19', MAJOR_HOURS],
  // Mercredi saint au lundi de Pâques.
  ['2026-04-01', '2026-04-06'],
  // Litanies : S. Marc, reportées au mardi, Rogations.
  ['2026-04-25', '2026-04-25', MAJOR_HOURS],
  ['2038-04-27', '2038-04-27', MAJOR_HOURS],
  ['2035-04-30', '2035-04-30', MAJOR_HOURS],
  // Dimanche d'après l'Épiphanie commémoré le jour de la Toussaint, et la veille au soir.
  ['2043-10-31', '2043-11-01', MAJOR_HOURS],
  ['2026-11-02', '2026-11-02'],
  // Quatre-Temps d'hiver, antiennes « O », S. Thomas, octave de Noël.
  ['2026-12-16', '2026-12-31', MAJOR_HOURS],
];

let database: OpenedContentDatabase | undefined;
let open: HourOpener;
const comparisons: OrationComparison[] = [];

beforeAll(async () => {
  if (!existsSync(PUBLIC_DATABASE_PATH)) {
    throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lance « npm run contenu ».`);
  }
  database = openContentDatabase(PUBLIC_DATABASE_PATH);
  const base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
  open = createHourOpener(base, 'engine');
  await runWithLimit(PERIODS, 2, async ([from, to, hours]) => {
    const said = await runHours({ from, to, ...(hours === undefined ? {} : { hours }) });
    comparisons.push(...said.flatMap((hour) => compareOrations(hour, open)));
  });
});
afterAll(() => database?.close());

/** Textes du moteur, égaux à ceux de DO : le premier test le prouve. */
const findTexts = (date: string, hour: OracleHourName, part: OrationComparison['part']): readonly string[] =>
  comparisons
    .filter((unit) => unit.date === date && unit.hour === hour && unit.part === part)
    .map(({ engine }) => engine ?? '');

const describeUnit = ({ date, hour, part }: OrationComparison) => `${date} ${hour}.${part}`;

describe('oraison, mémoires, conclusion et litanies égales à Divinum Officium', () => {
  test('aucun écart, et assez de textes comparés', () => {
    expect(comparisons.filter(({ status }) => status === 'different').map(describeUnit)).toEqual([]);
    const count = (part: OrationComparison['part']) =>
      comparisons.filter((unit) => unit.part === part && unit.status !== 'empty').length;
    expect(count('collect')).toBeGreaterThan(80);
    expect(count('memory')).toBeGreaterThan(15);
    expect(count('conclusion')).toBeGreaterThan(15);
    expect(count('litany')).toBe(3);
  });

  test('lignes vides : verset pascal d’une mémoire, et mémoire écrite dans un office', () => {
    const units = comparisons.filter(({ status }) => status === 'blank-lines');
    expect(new Set(units.map(({ part }) => part))).toEqual(new Set(['memory']));
    const isExpected = ({ date, engine }: OrationComparison) =>
      date === '2026-03-27' || /allelúja/iu.test(engine ?? '');
    expect(units.filter((unit) => !isExpected(unit)).map(describeUnit)).toEqual([]);
  });

  test('oraison vide des deux côtés : celle du gabarit à Prime et à Complies, et les défunts', () => {
    const empty = comparisons.filter(({ part, status }) => part === 'collect' && status === 'empty');
    const other = empty.filter(({ hour }) => hour !== 'Prima' && hour !== 'Completorium').map(describeUnit);
    expect(other.sort()).toEqual([
      '2026-11-02 Nona.collect',
      '2026-11-02 Sexta.collect',
      '2026-11-02 Tertia.collect',
    ]);
  });
});

describe('jours que la règle change : la comparaison les voit', () => {
  const countLines = (text: string | undefined, pattern: RegExp) => (text?.match(pattern) ?? []).length;

  test('S. Pierre et S. Paul : deux oraisons sous une conclusion à Laudes, une seule à Tierce', () => {
    for (const date of ['2027-01-25', '2027-02-22', '2026-06-30']) {
      const [lauds] = findTexts(date, 'Laudes', 'collect');
      expect(countLines(lauds, /^\$(?!Oremus)/gmu), date).toBe(1);
      expect(countLines(lauds, /^!Commemoratio/gmu), date).toBe(1);
      const [terce] = findTexts(date, 'Tertia', 'collect');
      expect(countLines(terce, /^!Commemoratio/gmu), date).toBe(0);
      expect(countLines(terce, /^\$(?!Oremus)/gmu), date).toBe(1);
    }
  });

  test('triduum : l’oraison avec ce qui l’entoure, à Prime aussi', () => {
    for (const date of ['2026-04-02', '2026-04-03', '2026-04-04']) {
      const [prime] = findTexts(date, 'Prima', 'collect');
      expect(prime, date).not.toBe('');
      expect(prime, date).not.toContain('&Dominus_vobiscum');
    }
    expect(findTexts('2026-04-06', 'Prima', 'collect')).toEqual(['']);
  });

  test('après les preces du mercredi saint, le salut cède à l’avis de DO', () => {
    expect(findTexts('2026-04-01', 'Laudes', 'collect')[0]).toMatch(/^\/:/u);
    expect(findTexts('2026-04-01', 'Tertia', 'collect')[0]).toMatch(/^&Dominus_vobiscum/u);
  });

  test('S. Thomas : la férie commémorée prend l’antienne « O » à Vêpres, la sienne à Laudes', () => {
    const readAntiphon = (hour: OracleHourName) =>
      findTexts('2026-12-21', hour, 'memory')[0]
        ?.split('\n')
        .find((line) => line.startsWith('Ant. '));
    expect(readAntiphon('Vespera')).toMatch(/^Ant\. O /u);
    expect(readAntiphon('Laudes')).not.toMatch(/^Ant\. O /u);
  });

  test('S. Pierre en mémoire : DO, et donc le moteur, disent deux conclusions de suite', () => {
    const [memory] = findTexts('2060-02-22', 'Laudes', 'memory');
    expect(countLines(memory, /^!Commemoratio/gmu)).toBe(2);
    expect(countLines(memory, /^\$(?!Oremus)/gmu)).toBe(1);
    expect(memory).toMatch(/\$Per Dominum\s*$/u);
    expect(findTexts('2060-02-22', 'Laudes', 'conclusion')[0]).toMatch(/^\$Qui vivis/u);
  });

  test('mémoire : le nom du saint dans son oraison propre, l’alléluia à son verset propre', () => {
    const [collect] = findTexts('2026-07-23', 'Laudes', 'memory');
    expect(collect).toMatch(/\$Oremus\nv\. /u);
    expect(collect).not.toMatch(/\bN\./u);
    const [paschal] = findTexts('2035-04-02', 'Vespera', 'memory');
    expect(paschal).toMatch(/^V\. .*allelúja\.$/mu);
    expect(paschal).toMatch(/^R\. .*allelúja\.$/mu);
  });

  test('mémoires présentes aux jours choisis pour elles, avec une conclusion', () => {
    const days: readonly (readonly [string, OracleHourName])[] = [
      ['2027-02-22', 'Laudes'],
      ['2026-03-27', 'Laudes'],
      ['2027-03-19', 'Vespera'],
      ['2043-10-31', 'Vespera'],
      ['2043-11-01', 'Laudes'],
      ['2027-08-14', 'Vespera'],
    ];
    for (const [date, hour] of days) {
      expect(findTexts(date, hour, 'memory').length, `${date} ${hour}`).toBeGreaterThan(0);
      expect(findTexts(date, hour, 'conclusion'), `${date} ${hour}`).not.toEqual(['']);
    }
  });
});

/**
 * Laudes d'un jour, par le script de l'oracle, puis `vigilia_commemoratio` appelée seule sur un fichier. Le script finit
 * par une ligne « vigilia TAB texte en JSON ».
 */
const VIGIL_SCRIPT = [
  'use strict; use warnings; use utf8;',
  'my ($script, $date, $file) = splice @ARGV;',
  "@ARGV = ('--from', $date, '--to', $date, '--hours', 'Laudes');",
  'do $script; die $@ if $@;',
  "print 'vigilia', chr(9), JSON::PP->new->encode([main::vigilia_commemoratio($file, 'Latin')]), chr(10);",
].join('\n');

describe('mémoire d’une vigile, face à `vigilia_commemoratio` de DO', () => {
  const readReference = (date: string, file: string): string => {
    const run = spawnSync(requirePerl(), ['-e', VIGIL_SCRIPT, HOURS_ORACLE_SCRIPT_PATH, date, file], {
      cwd: COPY,
      env: buildPerlEnvironment(process.env),
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: ORACLE_TIMEOUT_MS,
    });
    expect(run.status, run.stderr).toBe(0);
    const line = run.stdout.split('\n').find((text) => text.startsWith('vigilia\t'));
    if (line === undefined) throw new Error(`Aucune réponse de Divinum Officium pour ${file}.`);
    return (JSON.parse(line.slice('vigilia\t'.length)) as [string])[0];
  };

  /** Mémoire seule d'une vigile, lue par la table des fournisseurs, avec sa conclusion. */
  const readEngine = (lauds: OracleHour, file: string): string => {
    const context = open(lauds);
    const vigil = {
      id: file,
      file,
      origin: 'vigil',
      side: 2,
      key: '8501',
      ruleLines: parseRuleLines(''),
    } as const;
    const withVigil = { ...context, office: { ...context.office, commemorations: [vigil] } } as HourContext;
    const { parts } = HOUR_PROVIDERS.lauds!.Oratio!(withVigil, {
      title: 'Oratio',
      progress: { hasPreces: false, hasLitany: false },
    });
    const blocks = parts.find(({ key }) => key === 'commemorations')?.blocks ?? [];
    return blocks
      .flatMap(({ items }) => items.map((item) => (item.kind === 'script' ? item.text : `<${item.kind}>`)))
      .join('\n');
  };

  // Aucun de ces jours n'est un dimanche : l'antienne et le verset sont ceux de la férie.
  test.each([
    ['2026-06-23', 'Sancti/06-23'],
    ['2027-06-28', 'Sancti/06-28r'],
    ['2027-08-09', 'Sancti/08-09t'],
    ['2026-08-14', 'Sancti/08-14'],
  ])('%s : %s', async (date, file) => {
    const normalize = (text: string) =>
      text
        .replace(/^_\n/u, '')
        .replace(/\n{2,}/gu, '\n')
        .trim();
    const reference = normalize(readReference(date, file));
    expect(reference.length).toBeGreaterThan(100);
    const [lauds] = await runHours({ from: date, hours: ['Laudes'] });
    expect(normalize(readEngine(lauds!, file))).toBe(reference);
  });
});
