/**
 * Perl : où le trouver, et comment lancer `perl/dump-sections.pl` (ADR 0007, section 6.1).
 *
 * - `perl` du PATH d'abord (runners Linux de GitHub, Git Bash) ;
 * - sous Windows, à défaut, `usr/bin/perl.exe` du dossier de Git pour Windows, déduit de
 *   `git --exec-path` (PowerShell n'a pas ce Perl dans son PATH).
 *
 * La sortie de Perl fait environ 14 Mo : elle est lue en flux (`spawn`), jamais par `execFileSync`
 * et son tampon de 1 Mio.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Un Perl trouvé, et d'où il vient. */
export type PerlLocation = { executable: string; origin: 'path' | 'git-for-windows' };

/** Résultat d'une commande courte. */
export type CommandResult = { status: number | null; stdout: string };

/** Lance une commande courte ; injectable pour les tests. */
export type CommandRunner = (command: string, args: string[]) => CommandResult;

/** Ce dont `locatePerl` a besoin du système ; injectable pour les tests. */
export type PerlLookupEnvironment = {
  platform: NodeJS.Platform;
  runCommand: CommandRunner;
  fileExists: (path: string) => boolean;
};

function runCommand(command: string, args: string[]): CommandResult {
  const result = spawnSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  return { status: result.error ? null : result.status, stdout: result.stdout ?? '' };
}

const SYSTEM_ENVIRONMENT: PerlLookupEnvironment = {
  platform: process.platform,
  runCommand,
  fileExists: existsSync,
};

/** Dossiers remontés depuis `git --exec-path` (`<Git>/mingw64/libexec/git-core` : trois niveaux). */
const MAX_GIT_PARENT_LEVELS = 4;

/**
 * Cherche Perl.
 * @param environment Système à interroger (le vrai par défaut).
 * @returns Le Perl trouvé, ou `null`.
 */
export function locatePerl(environment: PerlLookupEnvironment = SYSTEM_ENVIRONMENT): PerlLocation | null {
  if (environment.runCommand('perl', ['-e', 'print 1']).status === 0) {
    return { executable: 'perl', origin: 'path' };
  }
  if (environment.platform !== 'win32') return null;
  const gitExecPath = environment.runCommand('git', ['--exec-path']);
  if (gitExecPath.status !== 0) return null;
  let directory = gitExecPath.stdout.trim();
  for (let level = 0; level < MAX_GIT_PARENT_LEVELS && directory !== ''; level++) {
    const parent = dirname(directory);
    if (parent === directory) break;
    directory = parent;
    const candidate = join(directory, 'usr', 'bin', 'perl.exe');
    if (environment.fileExists(candidate)) return { executable: candidate, origin: 'git-for-windows' };
  }
  return null;
}

/** Message quand Perl manque. */
export const PERL_NOT_FOUND_MESSAGE =
  'Perl introuvable : ni « perl » dans le PATH, ni le Perl de Git pour Windows (<Git>\\usr\\bin\\perl.exe). ' +
  "Sous Windows, lance « powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-windows.ps1 » pour vérifier l'installation.";

/** Sortie complète d'un passage de `dump-sections.pl`. */
export type DumpSectionsRun = { exitCode: number | null; stdout: string; stderr: string; durationMs: number };

/** Options de `runDumpSections`. */
export type DumpSectionsOptions = {
  perlExecutable: string;
  scriptPath: string;
  /** Racine de la copie de Divinum Officium : dossier courant de Perl. */
  cacheDirectory: string;
  /** Un argument `domaine:dossier` par dossier lu, ou `raw:domaine:dossier` (`listFolderArguments`). */
  folderArguments: string[];
};

/**
 * Lance `dump-sections.pl` et lit ses sorties en flux, décodées en UTF-8 à la fin (un caractère n'est
 * jamais coupé entre deux morceaux).
 * @param options Perl, script, copie de Divinum Officium et dossiers lus.
 * @returns Code de sortie, sorties standard et d'erreur, durée. Un code non nul n'est pas rejeté.
 * @throws Error si Perl ne peut pas être lancé.
 */
export function runDumpSections(options: DumpSectionsOptions): Promise<DumpSectionsRun> {
  const startedAt = Date.now();
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(options.perlExecutable, [options.scriptPath, ...options.folderArguments], {
      cwd: options.cacheDirectory,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));
    child.on('error', (error) =>
      rejectPromise(new Error(`Impossible de lancer Perl (${options.perlExecutable}) : ${error.message}`)),
    );
    child.on('close', (exitCode) =>
      resolvePromise({
        exitCode,
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: Buffer.concat(stderrChunks).toString('utf8'),
        durationMs: Date.now() - startedAt,
      }),
    );
  });
}
