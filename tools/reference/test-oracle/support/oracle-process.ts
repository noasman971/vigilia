// Oracle lancé par un test : Perl et la copie de Divinum Officium exigés, sorties dans un dossier
// temporaire. Sans eux, le fichier de test échoue avec un message qui dit quoi faire.
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, vi } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import type { OracleOutputKind } from '../../src/liturgy/oracle-line.ts';
import { LITURGY_ORACLE_SCRIPT_PATH } from '../../src/liturgy/oracle-paths.ts';
import {
  ORDINARY_ZERO_DIAGNOSTICS,
  ZERO_DIAGNOSTICS,
  buildPerlEnvironment,
  parseOracleDiagnostics,
  runPerlToFile,
} from '../../src/liturgy/run-oracle.ts';
import { locatePerl, PERL_NOT_FOUND_MESSAGE } from '../../src/perl-runtime.ts';

/** Copie de Divinum Officium. */
export const COPY = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;

/** Exécutable de Perl. Sans lui, ou sans la copie de Divinum Officium : une erreur qui dit quoi faire. */
export function requirePerl(): string {
  const perl = locatePerl();
  if (!existsSync(join(COPY, 'web', 'cgi-bin', 'missa', 'propers.pl'))) {
    throw new Error(`Copie de Divinum Officium absente (${COPY}) : lance « npm run contenu:sources ».`);
  }
  if (perl === null) throw new Error(PERL_NOT_FOUND_MESSAGE);
  return perl.executable;
}

/** Une demande : sortie, dates (comprises), et, pour l'ordinaire, le texte affiché. */
export type OracleRequest = {
  readonly kind: Exclude<OracleOutputKind, 'horas'>;
  readonly from: string;
  readonly to: string;
  readonly showsFinalText?: boolean;
};

function buildArguments({ kind, from, to, showsFinalText = false }: OracleRequest): string[] {
  const args = [LITURGY_ORACLE_SCRIPT_PATH, '--domain', 'missa', '--from', from, '--to', to];
  if (kind !== 'missa') args.push(`--${kind}`);
  if (showsFinalText) args.push('--final-text');
  return args;
}

/** Délai d'un test et d'une préparation : Perl met 2 à 10 s à partir sur un poste chargé (5 s par défaut). */
export const ORACLE_TIMEOUT_MS = 120_000;

/**
 * Prépare l'oracle pour un fichier de test (dossier temporaire ôté à la fin, délais allongés).
 * @returns Une fonction qui le lance comme le lanceur (même environnement), exige Perl sans erreur et des
 *   diagnostics à 0, et rend les lignes brutes.
 */
export function useOracle(): (request: OracleRequest) => Promise<string[]> {
  const perlExecutable = requirePerl();
  vi.setConfig({ testTimeout: ORACLE_TIMEOUT_MS, hookTimeout: ORACLE_TIMEOUT_MS });
  let directory = '';
  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), 'vigilia-test-oracle-'));
  });
  afterAll(() => rmSync(directory, { recursive: true, force: true }));
  return async (request) => {
    const lines: string[] = [];
    const run = await runPerlToFile({
      perlExecutable,
      args: buildArguments(request),
      cwd: COPY,
      env: buildPerlEnvironment(process.env),
      path: join(directory, `${request.kind}-${request.from}.jsonl`),
      onLine: (line) => lines.push(line),
    });
    expect(run.exitCode, run.stderr).toBe(0);
    const diagnostics = parseOracleDiagnostics(run.stderr);
    expect(diagnostics.otherLines).toEqual([]);
    const names = request.kind === 'ordinary' ? ORDINARY_ZERO_DIAGNOSTICS : ZERO_DIAGNOSTICS;
    for (const name of names.filter((name) => name !== 'unexpected-stderr-lines')) {
      expect(diagnostics.numbers[name], name).toBe(0);
    }
    expect(run.lineCount).toBe(lines.length);
    return lines;
  };
}
