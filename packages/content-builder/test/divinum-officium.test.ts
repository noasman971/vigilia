// Copie de Divinum Officium : testée sur des dépôts locaux jetables, sans réseau.
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  describeCacheProblem,
  ensureDivinumOfficiumCache,
  inspectDivinumOfficiumCache,
  selectSparseCheckoutPaths,
  type DivinumOfficiumConfig,
} from '../src/divinum-officium.ts';
import {
  createTemporaryRepository,
  removeTemporaryRepository,
  runGit,
  writeRepositoryFile,
} from './git-repository.ts';

const PUBLIC_PATHS = ['/web/www/missa/Latin/', '/web/www/Tabulae/', '/LICENSE'];
const PRIVATE_PATHS = ['/web/www/missa/Francais/'];

let sourceRoot = '';
let firstCommit = '';
let secondCommit = '';
const temporaryDirectories: string[] = [];

function commitAll(message: string): string {
  runGit(sourceRoot, ['add', '--all']);
  runGit(sourceRoot, ['commit', '--quiet', '--message', message]);
  return runGit(sourceRoot, ['rev-parse', 'HEAD']).trim();
}

function configFor(commit: string, publicSparseCheckoutPaths = PUBLIC_PATHS): DivinumOfficiumConfig {
  return {
    repositoryUrl: pathToFileURL(sourceRoot).href,
    commit,
    publicSparseCheckoutPaths,
    privateSparseCheckoutPaths: PRIVATE_PATHS,
  };
}

function createTemporaryDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), 'vigilia-copie-'));
  temporaryDirectories.push(directory);
  return directory;
}

function createCacheDirectoryPath(): string {
  return join(createTemporaryDirectory(), '.cache', 'divinum-officium');
}

beforeEach(() => {
  sourceRoot = createTemporaryRepository('vigilia-do-');
  runGit(sourceRoot, ['config', 'core.autocrlf', 'false']);
  // Autorise le clone partiel (« --filter ») depuis ce dépôt local.
  runGit(sourceRoot, ['config', 'uploadpack.allowFilter', 'true']);
  writeRepositoryFile(sourceRoot, 'web/www/missa/Latin/Sancti/10-07.txt', '[Introitus]\nGaudeamus\n');
  writeRepositoryFile(
    sourceRoot,
    'web/www/missa/Francais/Sancti/10-07.txt',
    '[Introitus]\nRéjouissons-nous\n',
  );
  writeRepositoryFile(sourceRoot, 'web/www/missa/English/Sancti/10-07.txt', '[Introitus]\nLet us rejoice\n');
  writeRepositoryFile(sourceRoot, 'web/www/Tabulae/Kalendaria/1960.txt', '10-07=10-07=Rosario=\n');
  writeRepositoryFile(sourceRoot, 'LICENSE', 'MIT\n');
  firstCommit = commitAll('premier');
  writeRepositoryFile(sourceRoot, 'web/www/missa/Latin/Sancti/10-07.txt', '[Introitus]\nGaudeamus omnes\n');
  secondCommit = commitAll('second');
});

afterEach(() => {
  removeTemporaryRepository(sourceRoot);
  for (const directory of temporaryDirectories.splice(0)) removeTemporaryRepository(directory);
});

describe('selectSparseCheckoutPaths', () => {
  test('le français seulement pour la base privée', () => {
    const config = configFor(firstCommit);
    expect(selectSparseCheckoutPaths(config, 'public')).toEqual(PUBLIC_PATHS);
    expect(selectSparseCheckoutPaths(config, 'private')).toEqual([...PUBLIC_PATHS, ...PRIVATE_PATHS]);
  });
});

describe('ensureDivinumOfficiumCache', () => {
  test('déjà présente au bon commit : ne fait rien', () => {
    runGit(sourceRoot, ['checkout', '--quiet', '--detach', firstCommit]);
    const announceDownload = vi.fn();

    expect(ensureDivinumOfficiumCache(configFor(firstCommit), sourceRoot, { announceDownload })).toBe(
      'alreadyPresent',
    );
    expect(announceDownload).not.toHaveBeenCalled();
    expect(runGit(sourceRoot, ['rev-parse', 'HEAD']).trim()).toBe(firstCommit);
  });

  test('présente à un autre commit : erreur, sans rien toucher', () => {
    runGit(sourceRoot, ['checkout', '--quiet', '--detach', firstCommit]);

    expect(() => ensureDivinumOfficiumCache(configFor(secondCommit), sourceRoot)).toThrow(
      `est au commit ${firstCommit}, alors que divinum-officium.json épingle ${secondCommit}`,
    );
    expect(runGit(sourceRoot, ['rev-parse', 'HEAD']).trim()).toBe(firstCommit);
  });

  test('dossier présent mais qui n’est pas un dépôt Git', () => {
    const directory = createTemporaryDirectory();

    expect(inspectDivinumOfficiumCache(configFor(firstCommit), directory)).toEqual({
      kind: 'notARepository',
    });
    expect(() => ensureDivinumOfficiumCache(configFor(firstCommit), directory)).toThrow(
      /n'est pas un dépôt Git/,
    );
  });

  test('bon commit, mais un dossier attendu manque', () => {
    const config = configFor(secondCommit, [...PUBLIC_PATHS, '/web/www/horas/Latin/']);

    expect(inspectDivinumOfficiumCache(config, sourceRoot)).toEqual({
      kind: 'incomplete',
      missingPaths: ['web/www/horas/Latin'],
    });
  });

  test('bon commit, mais un fichier modifié ou ajouté à la main : refusée', () => {
    writeFileSync(join(sourceRoot, 'web/www/missa/Latin/Sancti/10-07.txt'), '[Introitus]\nTexte changé\n');
    writeRepositoryFile(sourceRoot, 'web/www/missa/Latin/Sancti/12-25.txt', '[Introitus]\nAjouté\n');

    expect(inspectDivinumOfficiumCache(configFor(secondCommit), sourceRoot)).toEqual({
      kind: 'modified',
      changes: [' M web/www/missa/Latin/Sancti/10-07.txt', '?? web/www/missa/Latin/Sancti/12-25.txt'],
    });
    expect(() => ensureDivinumOfficiumCache(configFor(secondCommit), sourceRoot)).toThrow(
      /a été modifiée à la main : {2}M web\/www\/missa\/Latin\/Sancti\/10-07\.txt ; \?\? .*Supprime ce dossier/,
    );
  });

  test('absente : dépôt superficiel, partiel et sparse, au commit épinglé, sans le français', () => {
    const cacheDirectory = createCacheDirectoryPath();
    const announceDownload = vi.fn();

    expect(ensureDivinumOfficiumCache(configFor(firstCommit), cacheDirectory, { announceDownload })).toBe(
      'cloned',
    );

    expect(announceDownload).toHaveBeenCalledWith(PUBLIC_PATHS);
    expect(runGit(cacheDirectory, ['rev-parse', 'HEAD']).trim()).toBe(firstCommit);
    expect(existsSync(join(cacheDirectory, 'web/www/missa/Latin/Sancti/10-07.txt'))).toBe(true);
    expect(existsSync(join(cacheDirectory, 'LICENSE'))).toBe(true);
    expect(existsSync(join(cacheDirectory, 'web/www/missa/English'))).toBe(false);
    expect(existsSync(join(cacheDirectory, 'web/www/missa/Francais'))).toBe(false);
    expect(runGit(cacheDirectory, ['config', '--get', 'remote.origin.partialclonefilter']).trim()).toBe(
      'blob:none',
    );
    expect(runGit(cacheDirectory, ['config', '--get', 'core.autocrlf']).trim()).toBe('false');
    // Un seul commit : l'historique n'est pas téléchargé.
    expect(runGit(cacheDirectory, ['rev-parse', '--is-shallow-repository']).trim()).toBe('true');
    expect(runGit(cacheDirectory, ['rev-list', '--count', 'HEAD']).trim()).toBe('1');
    expect(ensureDivinumOfficiumCache(configFor(firstCommit), cacheDirectory)).toBe('alreadyPresent');
  });

  test('base privée : le français est ajouté à une copie publique prête', () => {
    const cacheDirectory = createCacheDirectoryPath();
    ensureDivinumOfficiumCache(configFor(secondCommit), cacheDirectory);
    const announceDownload = vi.fn();

    expect(inspectDivinumOfficiumCache(configFor(secondCommit), cacheDirectory, 'private')).toEqual({
      kind: 'incomplete',
      missingPaths: ['web/www/missa/Francais'],
    });
    expect(
      ensureDivinumOfficiumCache(configFor(secondCommit), cacheDirectory, {
        scope: 'private',
        announceDownload,
      }),
    ).toBe('completed');

    expect(announceDownload).toHaveBeenCalledWith(PRIVATE_PATHS);
    expect(existsSync(join(cacheDirectory, 'web/www/missa/Francais/Sancti/10-07.txt'))).toBe(true);
    expect(existsSync(join(cacheDirectory, 'web/www/missa/English'))).toBe(false);
    expect(inspectDivinumOfficiumCache(configFor(secondCommit), cacheDirectory, 'private')).toEqual({
      kind: 'ready',
    });
  });

  test('base privée absente : le message propose « -- --prive »', () => {
    const cacheDirectory = createCacheDirectoryPath();
    ensureDivinumOfficiumCache(configFor(secondCommit), cacheDirectory);
    const config = configFor(secondCommit);
    const state = inspectDivinumOfficiumCache(config, cacheDirectory, 'private');

    expect(describeCacheProblem(state, config, cacheDirectory, 'private')).toBe(
      `${cacheDirectory} n'a pas le français (web/www/missa/Francais). Lance « npm run contenu:sources -- --prive ».`,
    );
    expect(describeCacheProblem(state, config, cacheDirectory, 'public')).toMatch(/il manque/);
  });
});
