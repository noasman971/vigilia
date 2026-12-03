import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { EXIT_CODES, runCommandLine } from '../src/index.ts';

describe('runCommandLine', () => {
  test('sans argument ou avec --help : aide, code 0', () => {
    for (const args of [[], ['--help'], ['-h'], ['help']]) {
      const result = runCommandLine(args);
      expect(result.exitCode).toBe(EXIT_CODES.success);
      expect(result.stdout).toMatch(/^Usage : liturgy-cli <commande>/);
      expect(result.stdout).toMatch(/day <AAAA-MM-JJ> \[--explain\]/);
      expect(result.stdout).toMatch(/mass <AAAA-MM-JJ>/);
      expect(result.stdout).toMatch(/arrivent en phase 2/);
    }
  });

  test('day et mass : annoncées pour la phase 2, code 1', () => {
    for (const name of ['day', 'mass']) {
      const result = runCommandLine([name, '2026-10-07']);
      expect(result.exitCode).toBe(EXIT_CODES.commandNotAvailableYet);
      expect(result.stderr).toBe(
        `La commande « ${name} » arrive en phase 2. Elle n'est pas encore disponible.\n`,
      );
    }
  });

  test('commande inconnue : message et aide, code 2', () => {
    const result = runCommandLine(['office']);
    expect(result.exitCode).toBe(EXIT_CODES.usageError);
    expect(result.stderr).toMatch(/^Commande inconnue : « office »\./);
  });
});

describe('cli.ts', () => {
  test('s’exécute avec Node en retirant les types', () => {
    const cliPath = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
    const run = spawnSync(
      process.execPath,
      ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', cliPath, 'mass', '2026-10-07'],
      { encoding: 'utf8' },
    );
    expect(run.status).toBe(EXIT_CODES.commandNotAvailableYet);
    expect(run.stderr).toMatch(/arrive en phase 2/);
  });
});
