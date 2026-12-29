// Oracle des heures lancé par un test : `perl/hours-oracle.pl`, ou `perl/little-office-oracle.pl` pour le Petit Office,
// comme le lanceur (même environnement).
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, vi } from 'vitest';
import { createHoursLineReader, type OracleHour, type OracleHourName } from '../../src/liturgy/hours-line.ts';
import { checkHourWinner, findHoursPass, type HoursVotive } from '../../src/liturgy/hours-pass.ts';
import { HOURS_ZERO_DIAGNOSTICS } from '../../src/liturgy/hours-run.ts';
import { buildPerlEnvironment, parseOracleDiagnostics, runPerlToFile } from '../../src/liturgy/run-oracle.ts';
import { COPY, ORACLE_TIMEOUT_MS, requirePerl } from './oracle-process.ts';

/** Une demande : dates (comprises), heures (toutes par défaut), et une étape sautée exprès. */
export type HoursRequest = {
  readonly from: string;
  readonly to?: string;
  readonly hours?: readonly OracleHourName[];
  /** Office votif ; l'office du jour par défaut. */
  readonly votive?: HoursVotive;
  /** Raccourci fautif du script, pour les tests : l'étape de remise à neuf qu'il saute. */
  readonly skipReset?: 'setupstring-cache' | 'languages';
};

function buildArguments({ from, to = from, hours, votive, skipReset }: HoursRequest): string[] {
  const args = [findHoursPass(votive ?? null).scriptPath, '--from', from, '--to', to];
  if (hours !== undefined) args.push('--hours', hours.join(','));
  if (skipReset !== undefined) args.push('--skip-reset', skipReset);
  return args;
}

/**
 * Prépare l'oracle des heures pour un fichier de test (dossier temporaire ôté à la fin, délais allongés).
 * @returns Une fonction qui le lance, exige Perl sans erreur, des diagnostics à 0 et l'office demandé, et rend les heures.
 */
export function useHoursOracle(): (request: HoursRequest) => Promise<OracleHour[]> {
  const perlExecutable = requirePerl();
  vi.setConfig({ testTimeout: ORACLE_TIMEOUT_MS, hookTimeout: 2 * ORACLE_TIMEOUT_MS });
  let directory = '';
  let runCount = 0;
  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), 'vigilia-test-hours-'));
  });
  afterAll(() => rmSync(directory, { recursive: true, force: true }));
  return async (request) => {
    const reader = createHoursLineReader();
    const hours: OracleHour[] = [];
    const run = await runPerlToFile({
      perlExecutable,
      args: buildArguments(request),
      cwd: COPY,
      env: buildPerlEnvironment(process.env),
      path: join(directory, `${++runCount}.jsonl`),
      onLine: (line) => {
        const hour = reader.readLine(line);
        if (hour === null) return;
        checkHourWinner(hour, findHoursPass(request.votive ?? null).winnerPattern);
        hours.push(hour);
      },
    });
    expect(run.exitCode, run.stderr).toBe(0);
    const diagnostics = parseOracleDiagnostics(run.stderr);
    expect(diagnostics.otherLines).toEqual([]);
    for (const name of HOURS_ZERO_DIAGNOSTICS.filter((name) => name !== 'unexpected-stderr-lines')) {
      expect(diagnostics.numbers[name], name).toBe(0);
    }
    expect(diagnostics.numbers['merged-headings'], 'merged-headings').toBe(reader.countSeparatedHeadings());
    expect(diagnostics.numbers.units).toBe(hours.length);
    return hours;
  };
}
