// Recherche de Perl avec un système simulé : aucun Perl n'est lancé ici.
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { locatePerl, type CommandResult, type PerlLookupEnvironment } from '../src/perl-runtime.ts';

const GIT_ROOT = join('C:', 'Program Files', 'Git');
const GIT_EXEC_PATH = join(GIT_ROOT, 'mingw64', 'libexec', 'git-core');
const GIT_PERL = join(GIT_ROOT, 'usr', 'bin', 'perl.exe');

function createEnvironment(options: {
  platform: NodeJS.Platform;
  isPerlOnPath: boolean;
  gitExecPath?: string;
  existingFiles?: string[];
}): PerlLookupEnvironment & { commands: string[] } {
  const commands: string[] = [];
  return {
    platform: options.platform,
    commands,
    runCommand(command: string, args: string[]): CommandResult {
      commands.push([command, ...args].join(' '));
      if (command === 'perl')
        return { status: options.isPerlOnPath ? 0 : null, stdout: options.isPerlOnPath ? '1' : '' };
      if (command === 'git' && options.gitExecPath !== undefined)
        return { status: 0, stdout: `${options.gitExecPath}\n` };
      return { status: null, stdout: '' };
    },
    fileExists: (path: string) => (options.existingFiles ?? []).includes(path),
  };
}

describe('locatePerl', () => {
  test('Perl du PATH d’abord, sans interroger Git', () => {
    const environment = createEnvironment({
      platform: 'win32',
      isPerlOnPath: true,
      gitExecPath: GIT_EXEC_PATH,
    });
    expect(locatePerl(environment)).toEqual({ executable: 'perl', origin: 'path' });
    expect(environment.commands).toEqual(['perl -e print 1']);
  });

  test('Windows sans Perl dans le PATH : celui de Git pour Windows, trois dossiers plus haut', () => {
    const environment = createEnvironment({
      platform: 'win32',
      isPerlOnPath: false,
      gitExecPath: GIT_EXEC_PATH,
      existingFiles: [GIT_PERL],
    });
    expect(locatePerl(environment)).toEqual({ executable: GIT_PERL, origin: 'git-for-windows' });
  });

  test('Windows sans Git, ou sans perl.exe chez Git : introuvable', () => {
    expect(locatePerl(createEnvironment({ platform: 'win32', isPerlOnPath: false }))).toBeNull();
    expect(
      locatePerl(createEnvironment({ platform: 'win32', isPerlOnPath: false, gitExecPath: GIT_EXEC_PATH })),
    ).toBeNull();
  });

  test('Linux sans Perl : introuvable, Git n’est pas interrogé', () => {
    const environment = createEnvironment({
      platform: 'linux',
      isPerlOnPath: false,
      gitExecPath: GIT_EXEC_PATH,
    });
    expect(locatePerl(environment)).toBeNull();
    expect(environment.commands).toEqual(['perl -e print 1']);
  });
});
