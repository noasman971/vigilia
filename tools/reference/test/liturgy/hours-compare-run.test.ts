// Comparaison des heures de bout en bout, sur un mois factice : contrôle croisé, clé active sans moteur, nombres
// attendus, oracles absents, modifiés ou périmés.
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { listMonthDates, type HoursCompareOptions } from '../../src/liturgy/hours-command.ts';
import { runHoursComparison, type HoursCompareInput } from '../../src/liturgy/hours-compare-run.ts';
import type { HoursVigiliaSide } from '../../src/liturgy/hours-comparison.ts';
import { createHoursCrossCheck } from '../../src/liturgy/hours-cross-check.ts';
import {
  listHoursCountMismatches,
  parseHoursExpectedCounts,
  readHoursExpectedCounts,
  writeHoursExpectedCounts,
  type HoursExpectedCounts,
} from '../../src/liturgy/hours-expected-counts.ts';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';
import { openHoursOracle } from '../../src/liturgy/hours-outputs.ts';
import { findHoursPass } from '../../src/liturgy/hours-pass.ts';
import { HOURS_EXPECTED_COUNTS_PATH } from '../../src/liturgy/hours-paths.ts';
import { computeFileSha256Label } from '../../src/liturgy/oracle-fingerprints.ts';
import { buildOracleManifest, writeOracleManifest } from '../../src/liturgy/oracle-manifest.ts';
import type { OfficeDayLine } from '../../src/liturgy/oracle-line.ts';
import { ORACLE_MANIFEST_FILE_NAME } from '../../src/liturgy/oracle-paths.ts';
import {
  FAKE_COLOR,
  FAKE_COMMIT,
  FAKE_SCRIPTS,
  createHour,
  createHourContent,
  createHourState,
  createHoursCacheKey,
  createMonth,
  writeMonth,
} from './hours-fixtures.ts';
import { createOfficeLine } from './oracle-fixtures.ts';

const MONTH = '2026-02';
const RANGE = { first: MONTH, last: MONTH };
let root = '';

/** Laudes du calendrier, d'accord avec `createHour`. */
function createOffice(date: string, overrides: Partial<OfficeDayLine> = {}): OfficeDayLine {
  return createOfficeLine(date, { color: FAKE_COLOR, ...overrides });
}

/** Oracle du calendrier : les jours du mois seulement, d'accord avec les heures factices. */
function writeCalendarOracle(directory: string): void {
  mkdirSync(directory, { recursive: true });
  const fileName = 'horas-2026.jsonl';
  const lines = listMonthDates(MONTH).map((date) => JSON.stringify(createOffice(date)));
  writeFileSync(join(directory, fileName), `${lines.join('\n')}\n`);
  const { divinumOfficiumCommit, sparseCheckoutPatterns, scripts, perlVersion, platform } =
    createHoursCacheKey();
  const output = {
    kind: 'horas' as const,
    year: 2026,
    sha256: computeFileSha256Label(join(directory, fileName)),
    unitCount: lines.length,
    diagnostics: {},
  };
  const cacheKey = { divinumOfficiumCommit, sparseCheckoutPatterns, scripts, perlVersion, platform };
  writeOracleManifest(
    directory,
    ORACLE_MANIFEST_FILE_NAME,
    buildOracleManifest(cacheKey, null, new Map([[fileName, output]])),
  );
}

function writeHours(name: string, change?: (hour: OracleHour) => OracleHour): string {
  const directory = join(root, name);
  mkdirSync(directory, { recursive: true });
  writeMonth(directory, MONTH, createMonth(MONTH, change));
  return directory;
}

function createExpected(comparedKeys: Record<string, 'active'> = {}): HoursExpectedCounts {
  return {
    range: { ...RANGE, days: 0, hours: 0 },
    policies: { fidelity: 'divinum-officium', settings: 'current' },
    comparedKeys,
    keys: {},
    attributedDifferences: {},
    crossCheck: { days: 0, sameWinner: 0, sameState: 0, sameCommemorations: 0, withoutCommemorations: 0 },
    oracleFingerprints: { platform: 'win32-x64', divinumOfficiumCommit: FAKE_COMMIT, outputs: {} },
  };
}

function run(
  hoursOracle: string,
  input: Partial<HoursCompareInput> = {},
  options: Partial<HoursCompareOptions> = {},
) {
  return runHoursComparison(
    {
      mode: 'report',
      range: null,
      hoursOracle,
      oracle: join(root, 'calendar'),
      output: root,
      base: join(root, 'aucune-base.sqlite'),
      ...options,
    },
    { pinnedCommit: FAKE_COMMIT, scripts: FAKE_SCRIPTS, expected: createExpected(), side: null, ...input },
  );
}

/** Moteur factice d'accord avec les heures factices. */
const AGREEING_SIDE: HoursVigiliaSide = {
  label: 'factice',
  computeHour: () => ({ winner: 'Sancti/99-01', script: ['#Pars ficta\nLinea ficta.\n&voca\n'] }),
  listDayDecisions: () => [],
  listHourDecisions: () => [],
};

let oracle = '';
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'vigilia-hours-compare-'));
  writeCalendarOracle(join(root, 'calendar'));
  oracle = writeHours('hours');
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('runHoursComparison', () => {
  test('sans moteur ni clé active : contrôle croisé complet, aucun problème de fond', () => {
    const outcome = run(oracle);
    expect(outcome.problems).toEqual([]);
    expect(outcome.comparison).toBeNull();
    expect(outcome.measured.range).toEqual({ ...RANGE, days: 28, hours: 224 });
    expect(outcome.measured.crossCheck).toEqual({
      days: 28,
      sameWinner: 28,
      sameState: 28,
      sameCommemorations: 28,
      withoutCommemorations: 0,
    });
    expect(outcome.measured.keys).toEqual({});
  });

  test('les nombres mesurés, une fois attendus, sont égaux ; une plage demandée n’est pas jugée', () => {
    const { measured, mismatches } = run(oracle);
    expect(mismatches.length).toBeGreaterThan(0);
    expect(run(oracle, { expected: measured }).mismatches).toEqual([]);
    const elsewhere = {
      ...createExpected(),
      range: { first: '2030-01', last: '2030-01', days: 0, hours: 0 },
    };
    expect(run(oracle, { expected: elsewhere }, { range: RANGE }).mismatches).toEqual([]);
  });

  test('une clé déclarée est comparée, celle de l’heure entière aussi ; les autres non', () => {
    const expected = createExpected({ 'hours.prime.script': 'active', 'hours.prime.winner': 'active' });
    const outcome = run(oracle, { expected, side: AGREEING_SIDE });
    expect(Object.keys(outcome.measured.keys)).toEqual(['hours.prime.script', 'hours.prime.winner']);
    expect(outcome.measured.keys['hours.prime.script']).toMatchObject({ identical: 28, different: 0 });
    expect(outcome.problems).toEqual([]);
  });

  test('clé active sans moteur : un problème, pas un silence', () => {
    const expected = createExpected({ 'hours.lauds.winner': 'active' });
    expect(run(oracle, { expected }).problems).toEqual([expect.stringMatching(/sans côté Vigilia/u)]);
  });

  test('écart de fidélité, et écart des réglages sans décision : deux problèmes par unité, au plus', () => {
    const expected = createExpected({ 'hours.lauds.winner': 'active' });
    const wrong: HoursVigiliaSide = { ...AGREEING_SIDE, computeHour: () => ({ winner: 'Sancti/99-09' }) };
    expect(run(oracle, { expected, side: wrong }).problems).toHaveLength(28);
    const settingsOnly: HoursVigiliaSide = {
      ...AGREEING_SIDE,
      computeHour: (_date, _hour, { policy }) => ({
        winner: policy === 'current' ? 'Sancti/99-09' : 'Sancti/99-01',
      }),
    };
    const { problems } = run(oracle, { expected, side: settingsOnly });
    expect(problems).toHaveLength(28);
    expect(problems[0]).toMatch(/écart des réglages sans décision/u);
  });

  test('écart attribué : compté à sa décision, sans problème', () => {
    const trace = {
      decisionId: 'fictaDecisio',
      option: 'code',
      outcomes: { do: 'a', code: 'b' },
      optionsDisagree: true,
    };
    const side: HoursVigiliaSide = {
      label: 'factice',
      computeHour: (date, _hour, { policy }) => ({
        winner: policy === 'current' && date === '2026-02-28' ? 'Sancti/99-09' : 'Sancti/99-01',
      }),
      listDayDecisions: (date) => (date === '2026-03-01' ? [trace] : []),
      listHourDecisions: () => [],
    };
    const outcome = run(oracle, { expected: createExpected({ 'hours.vespers.winner': 'active' }), side });
    expect(outcome.problems).toEqual([]);
    expect(outcome.measured.attributedDifferences).toEqual({ fictaDecisio: 1 });
  });

  test('partie sans clé et Laudes en désaccord avec le calendrier : des problèmes', () => {
    const directory = writeHours('wrong', (hour) => {
      if (hour.date !== '2026-02-03' || hour.hour !== 'Laudes') return hour;
      const content = createHourContent({ martyrology: 'Textus fictus.' });
      return { ...hour, content, state: createHourState({ winner: 'Sancti/99-09.txt' }) };
    });
    expect(run(directory).problems).toEqual([
      expect.stringMatching(/contrôle croisé : 2026-02-03 : gagnant Sancti\/99-09\.txt/u),
      expect.stringMatching(/lauds\|martyrology : partie rendue 1 fois/u),
    ]);
  });
});

describe('oracles inutilisables', () => {
  test('mois absent : la commande à lancer', () => {
    const range = { first: '2026-02', last: '2026-03' };
    expect(() => run(oracle, {}, { range })).toThrow(
      /hours-2026-03\.jsonl.*--hours --from 2026-02 --to 2026-03/su,
    );
  });

  test('script changé depuis le calcul : oracle périmé, et la commande à lancer', () => {
    const scripts = { 'perl/fake.pl': `sha256:${'d'.repeat(64)}` };
    expect(() => run(oracle, { scripts })).toThrow(/périmé.*perl\/fake\.pl a changé.*liturgie:oracle/su);
  });

  test('dossier du Petit Office : refusé, même si le script commun n’a pas changé', () => {
    const directory = join(root, 'little-office');
    mkdirSync(directory);
    const scripts = { ...FAKE_SCRIPTS, 'perl/votive.pl': `sha256:${'d'.repeat(64)}` };
    writeMonth(directory, MONTH, createMonth(MONTH), createHoursCacheKey({ scripts }));
    expect(() => run(directory)).toThrow(/Oracle des heures attendu.*autre passe.*perl\/votive\.pl/su);
  });

  test('l’inverse : les heures du jour à la place du Petit Office, et la commande à lancer', () => {
    const scripts = { ...FAKE_SCRIPTS, 'perl/votive.pl': `sha256:${'d'.repeat(64)}` };
    const origin = { pinnedCommit: FAKE_COMMIT, scripts, pass: findHoursPass('C12') };
    expect(() => openHoursOracle(oracle, origin, RANGE)).toThrow(
      /Oracle du Petit Office attendu.*--hours --votive C12 --from 2026-02 --to 2026-02/su,
    );
  });

  test('dossier vide, autre commit, fichier modifié, diagnostic non nul', () => {
    expect(() => run(join(root, 'nowhere'))).toThrow(/Oracle des heures absent/u);
    expect(() => run(oracle, { pinnedCommit: 'd'.repeat(40) })).toThrow(/du commit a{40}/u);
    const changed = writeHours('changed');
    appendFileSync(join(changed, 'hours-2026-02.jsonl'), '\n');
    expect(() => run(changed)).toThrow(/ou modifié/u);
    const short = join(root, 'short');
    mkdirSync(short);
    writeMonth(short, MONTH, createMonth(MONTH).slice(1));
    expect(() => run(short)).toThrow(/223 heures lues/u);
  });

  test('oracle du calendrier absent : le contrôle croisé le dit', () => {
    expect(() => run(oracle, {}, { oracle: join(root, 'nowhere') })).toThrow(/le contrôle croisé le lit/u);
  });
});

describe('createHoursCrossCheck', () => {
  function check(hour: OracleHour, office = createOffice(hour.date)) {
    const crossCheck = createHoursCrossCheck();
    crossCheck.add(hour, office);
    return crossCheck.finish();
  }

  test.each([
    'rank',
    'rankLine',
    'title',
    'classLabel',
    'color',
    'commune',
    'communeType',
    'week',
    'temporal',
  ] as const)('%s différent : un problème qui le nomme', (field) => {
    const { counts, problems } = check(createHour({ state: createHourState({ [field]: 'aliud' }) }));
    expect(problems).toEqual([`2026-02-03 : ${field} diffère(nt) du calendrier.`]);
    expect(counts).toMatchObject({ sameWinner: 1, sameState: 0, sameCommemorations: 1 });
  });

  test('jour, règles et mémoires (clé, origine, ordre) comparés aussi', () => {
    expect(check(createHour({ state: createHourState({ dayOfWeek: 4 }) })).problems).toHaveLength(1);
    expect(check(createHour({ state: createHourState({ rule: [] }) })).problems).toHaveLength(1);
    const [item] = createHour().commemorations!;
    expect(check(createHour({ commemorations: [{ ...item!, key: '1' }] })).problems).toHaveLength(1);
    expect(check(createHour({ commemorations: [] })).problems).toHaveLength(1);
  });

  test('mémoires non dites : comptées à part ; chaîne vide égale à null ; jour absent signalé', () => {
    const none = check(createHour({ commemorations: null }));
    expect(none.counts.withoutCommemorations).toBe(1);
    expect(none.problems).toEqual([]);
    const empty = createHour({ state: createHourState({ commune: null }) });
    expect(check(empty, createOffice(empty.date, { commune: '' })).problems).toEqual([]);
    const crossCheck = createHoursCrossCheck();
    crossCheck.add(createHour(), undefined);
    expect(crossCheck.finish()).toMatchObject({
      counts: { days: 0 },
      problems: [expect.stringMatching(/absent/u)],
    });
  });
});

describe('hours-expected-counts.json', () => {
  test('le fichier versionné est valide, et ses nombres vont avec ses clés comparées', () => {
    const expected = readHoursExpectedCounts(HOURS_EXPECTED_COUNTS_PATH);
    const { crossCheck, range } = expected;
    expect(range.hours).toBe(range.days * 8);
    expect(crossCheck.sameWinner).toBe(range.days);
    expect(crossCheck.sameState).toBe(range.days);
    expect(crossCheck.sameCommemorations + crossCheck.withoutCommemorations).toBe(range.days);
    for (const [family, counts] of Object.entries(expected.keys)) {
      expect(expected.comparedKeys[family]).toBe('active');
      expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(range.days);
    }
  });

  test('s’écrit et se relit ; refuse une famille inconnue, un tableau et une plage à l’envers', () => {
    const path = join(root, 'expected.json');
    const expected = createExpected({ 'hours.lauds.winner': 'active' });
    writeHoursExpectedCounts(path, expected);
    expect(readHoursExpectedCounts(path)).toEqual(expected);
    const parse = (change: object) => () => parseHoursExpectedCounts({ ...expected, ...change }, 'essai');
    expect(parse({ comparedKeys: { 'hours.lauds.inconnue': 'active' } })).toThrow(
      /hours\.lauds\.inconnue : Clé invalide/u,
    );
    expect(parse({ comparedKeys: ['hours.lauds.winner'] })).toThrow(/invalide/u);
    expect(parse({ range: { first: '2026-03', last: '2026-02', days: 0, hours: 0 } })).toThrow(
      /après le dernier/u,
    );
  });

  test('chaque nombre qui bouge est nommé ; la plateforme n’en est pas un', () => {
    const expected = createExpected();
    const measured: HoursExpectedCounts = {
      ...expected,
      crossCheck: { ...expected.crossCheck, sameWinner: 3 },
      oracleFingerprints: {
        ...expected.oracleFingerprints,
        platform: 'linux-x64',
        outputs: { 'hours-2026-02.jsonl': `sha256:${'e'.repeat(64)}` },
      },
    };
    expect(listHoursCountMismatches(expected, measured)).toEqual([
      'crossCheck.sameWinner : attendu 0, mesuré 3',
      `oracleFingerprints.outputs.hours-2026-02.jsonl : attendu absent, mesuré "sha256:${'e'.repeat(64)}"`,
    ]);
  });
});
