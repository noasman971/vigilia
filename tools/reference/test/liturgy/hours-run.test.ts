// Lanceur des heures, avec un faux script (Node à la place de Perl) : calcul, reprise, échec d'un mois.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';
import { readHoursManifest, type HoursManifest } from '../../src/liturgy/hours-manifest.ts';
import { findHoursPass } from '../../src/liturgy/hours-pass.ts';
import {
  HOURS_ZERO_DIAGNOSTICS,
  SEPARATED_HEADINGS_DIAGNOSTIC,
  buildHoursArguments,
  listHoursOutputProblems,
  runHoursMonths,
  runWithLimit,
  type HoursRunContext,
} from '../../src/liturgy/hours-run.ts';
import {
  createHour,
  createHourState,
  createHoursCacheKey,
  createHoursDiagnostics,
  createMonth,
  serializeHours,
} from './hours-fixtures.ts';

let directory = '';
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'vigilia-hours-run-'));
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

/**
 * Faux script : rend le mois préparé, note chaque lancement, échoue si le mois n'est pas préparé.
 * `changes` remplace ou ajoute des diagnostics.
 */
function writeFakeScript(changes: Readonly<Record<string, string>> = {}): string {
  const path = join(directory, 'fake-oracle.mjs');
  const diagnostics = Object.entries({ ...createHoursDiagnostics(224), ...changes }).filter(
    ([name]) => name !== 'unexpected-stderr-lines',
  );
  writeFileSync(
    path,
    `import { appendFileSync, readFileSync } from 'node:fs';
const from = process.argv[process.argv.indexOf('--from') + 1];
appendFileSync(${JSON.stringify(join(directory, 'launches.txt'))}, from + '\\n');
process.stdout.write(readFileSync(${JSON.stringify(directory)} + '/source-' + from.slice(0, 7) + '.jsonl'));
process.stderr.write(${JSON.stringify(diagnostics.map(([name, value]) => `diagnostic\t${name}\t${value}\n`).join(''))});
`,
  );
  return path;
}

function createContext(overrides: Partial<HoursRunContext> = {}): HoursRunContext {
  return {
    perlExecutable: process.execPath,
    scriptPath: writeFakeScript(),
    cacheDirectory: directory,
    outputDirectory: directory,
    cacheKey: createHoursCacheKey(),
    previousManifest: readHoursManifest(directory),
    isForced: false,
    winnerPattern: null,
    log: () => {},
    ...overrides,
  };
}

function prepareMonth(month: string, change?: (hour: OracleHour) => OracleHour): void {
  writeFileSync(
    join(directory, `source-${month}.jsonl`),
    `${serializeHours(createMonth(month, change)).join('\n')}\n`,
  );
}

function readLaunches(): string[] {
  return readFileSync(join(directory, 'launches.txt'), 'utf8').trim().split('\n').sort();
}

describe('runHoursMonths', () => {
  test('calcule, puis reprend du cache ; --force recalcule', { timeout: 60_000 }, async () => {
    prepareMonth('2026-02');
    const first = await runHoursMonths(['2026-02'], 4, createContext());
    expect(first.failures).toEqual([]);
    expect(first.outcomes).toMatchObject([{ fileName: 'hours-2026-02.jsonl', isReused: false }]);
    expect(first.outcomes[0]!.output.hourCount).toBe(224);
    expect(listHoursOutputProblems('x', first.outcomes[0]!.output)).toEqual([]);
    const second = await runHoursMonths(['2026-02'], 4, createContext());
    expect(second.outcomes).toMatchObject([{ isReused: true }]);
    expect(readLaunches()).toEqual(['2026-02-01']);
    await runHoursMonths(['2026-02'], 4, createContext({ isForced: true }));
    expect(readLaunches()).toEqual(['2026-02-01', '2026-02-01']);
  });

  test(
    'un mois qui échoue laisse les autres au manifeste : la reprise ne refait que lui',
    { timeout: 60_000 },
    async () => {
      prepareMonth('2026-02');
      const run = await runHoursMonths(['2026-01', '2026-02'], 2, createContext());
      expect(run.failures.map(({ fileName }) => fileName)).toEqual(['hours-2026-01.jsonl']);
      const manifest = readHoursManifest(directory) as HoursManifest;
      expect(Object.keys(manifest.outputs)).toEqual(['hours-2026-02.jsonl']);
      const again = await runHoursMonths(['2026-02'], 2, createContext());
      expect(again.outcomes).toMatchObject([{ isReused: true }]);
    },
  );
});

test('lignes sans clé : un problème, et les heures à regarder', { timeout: 60_000 }, async () => {
  prepareMonth('2026-02');
  const messages: string[] = [];
  const context = createContext({ log: (message) => messages.push(message) });
  writeFakeScript({ 'uncovered-lines': '3', 'uncovered-hours': '2026-02-03, Laudes' });
  const { outcomes } = await runHoursMonths(['2026-02'], 1, context);
  expect(messages).toContain('hours-2026-02.jsonl : lignes sans clé : 2026-02-03, Laudes.');
  expect(listHoursOutputProblems('f', outcomes[0]!.output)).toEqual(['f : uncovered-lines = 3 (0 attendu).']);
});

describe('passe du Petit Office', () => {
  const { winnerPattern } = findHoursPass('C12');
  const say = (winner: string) => (hour: OracleHour) => ({ ...hour, state: createHourState({ winner }) });

  test(
    'ses quatre formulaires sont acceptés, l’office du jour non : le mois n’est pas gardé',
    { timeout: 60_000 },
    async () => {
      prepareMonth('2026-02', (hour) =>
        say(`Commune/C12${['', 'A', 'N', 'Q'][Number(hour.date.slice(-2)) % 4]}.txt`)(hour),
      );
      const good = await runHoursMonths(['2026-02'], 1, createContext({ winnerPattern }));
      expect(good.failures).toEqual([]);
      prepareMonth('2026-02', (hour) =>
        say(hour.date === '2026-02-11' ? 'Sancti/02-11.txt' : 'Commune/C12.txt')(hour),
      );
      const { failures } = await runHoursMonths(
        ['2026-02'],
        1,
        createContext({ winnerPattern, isForced: true }),
      );
      expect(String(failures[0]?.error)).toContain('2026-02-11, Matutinum : Sancti/02-11.txt');
    },
  );

  test('chaque passe a ses fichiers ; l’office du jour n’est pas contrôlé', () => {
    const accepted = ['C12', 'C12A', 'C12N', 'C12Q'].map((name) => `Commune/${name}.txt`);
    expect(accepted.filter((file) => winnerPattern?.test(file))).toEqual(accepted);
    const refused = ['Commune/C11.txt', 'Commune/C1.txt', 'CommuneM/C12.txt', 'Commune/C12p.txt'];
    expect(refused.filter((file) => winnerPattern?.test(file))).toEqual([]);
    expect(findHoursPass(null).winnerPattern).toBeNull();
  });

  test(
    'étiquettes rendues à leur section : comptées au manifeste, sans problème',
    { timeout: 60_000 },
    async () => {
      const [section] = createHour().sections;
      prepareMonth('2026-02', (hour) => ({
        ...hour,
        sections:
          hour.date !== '2026-02-03' || hour.hour !== 'Sexta'
            ? hour.sections
            : [
                { ...section!, display: 'Linea ficta.\nTextus.\n<<Pars altera>> \n\nLinea altera.' },
                { ...section!, label: 'Pars altera', script: 'Linea altera.', display: null, calls: [] },
              ],
      }));
      const context = createContext();
      writeFakeScript({ 'merged-headings': '1' });
      const { outcomes } = await runHoursMonths(['2026-02'], 1, context);
      const { output } = outcomes[0]!;
      expect(output.diagnostics[SEPARATED_HEADINGS_DIAGNOSTIC]).toBe(1);
      expect(listHoursOutputProblems('f', output)).toEqual([]);
    },
  );
});

describe('listHoursOutputProblems', () => {
  const output = { month: '2026-02', sha256: `sha256:${'0'.repeat(64)}`, hourCount: 224 };

  test.each(HOURS_ZERO_DIAGNOSTICS)('%s non nul ou absent : un problème', (name) => {
    const diagnostics = createHoursDiagnostics(224);
    expect(listHoursOutputProblems('f', { ...output, diagnostics: { ...diagnostics, [name]: 1 } })).toEqual([
      `f : ${name} = 1 (0 attendu).`,
    ]);
    const rest = Object.fromEntries(Object.entries(diagnostics).filter(([key]) => key !== name));
    expect(listHoursOutputProblems('f', { ...output, diagnostics: rest })).toHaveLength(1);
  });

  test('étiquette au milieu d’une unité : un problème, sauf si le lecteur l’a rendue à sa section', () => {
    const list = (changes: Record<string, number>) =>
      listHoursOutputProblems('f', {
        ...output,
        diagnostics: { ...createHoursDiagnostics(224), ...changes },
      });
    expect(list({ 'merged-headings': 1 })).toEqual(['f : merged-headings = 1 (0 attendu).']);
    expect(list({ 'merged-headings': 1, [SEPARATED_HEADINGS_DIAGNOSTIC]: 1 })).toEqual([]);
    expect(list({ 'merged-headings': 0, [SEPARATED_HEADINGS_DIAGNOSTIC]: 1 })).toHaveLength(1);
    const rest = Object.fromEntries(
      Object.entries(createHoursDiagnostics(224)).filter(([name]) => name !== 'merged-headings'),
    );
    expect(listHoursOutputProblems('f', { ...output, diagnostics: rest })).toEqual([
      'f : merged-headings = absent (0 attendu).',
    ]);
  });

  test('huit heures par jour exigées, lues et annoncées', () => {
    const diagnostics = createHoursDiagnostics(224);
    expect(listHoursOutputProblems('f', { ...output, hourCount: 223, diagnostics })).toHaveLength(1);
    expect(
      listHoursOutputProblems('f', { ...output, diagnostics: createHoursDiagnostics(223) }),
    ).toHaveLength(1);
  });
});

test('buildHoursArguments : du premier au dernier jour du mois', () => {
  expect(buildHoursArguments('s.pl', '2028-02')).toEqual([
    's.pl',
    '--from',
    '2028-02-01',
    '--to',
    '2028-02-29',
  ]);
});

test('runWithLimit : jamais plus de travaux que la limite, et chacun fait une fois', async () => {
  let running = 0;
  let peak = 0;
  const done: number[] = [];
  await runWithLimit([1, 2, 3, 4, 5], 2, async (item) => {
    running++;
    peak = Math.max(peak, running);
    await new Promise((resolve) => setTimeout(resolve, 5));
    running--;
    done.push(item);
  });
  expect(peak).toBe(2);
  expect(done.sort()).toEqual([1, 2, 3, 4, 5]);
});
