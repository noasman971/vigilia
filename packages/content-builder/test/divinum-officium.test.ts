// Copie de Divinum Officium : testée sur des dépôts locaux jetables, sans réseau.
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { validateWithSchema } from '@vigilia/content-schema';
import {
  describeCacheProblem,
  divinumOfficiumConfigSchema,
  ensureDivinumOfficiumCache,
  inspectDivinumOfficiumCache,
  isContentPath,
  listLanguageIndependentFolders,
  readDivinumOfficiumConfig,
  selectSparseCheckoutPaths,
  type DivinumOfficiumConfig,
} from '../src/divinum-officium.ts';
import { DIVINUM_OFFICIUM_CONFIG_PATH } from '../src/paths.ts';
import { createTestConfig } from './content-fixtures.ts';
import {
  createTemporaryRepository,
  removeTemporaryRepository,
  runGit,
  writeRepositoryFile,
} from './git-repository.ts';

// Chaque test lance Git plusieurs fois (dépôt jetable, clone partiel). Sous la charge de la suite
// complète, sur un poste lent (antivirus : `git --version` environ 280 ms), un test a dépassé les 5 s
// par défaut (relecture de P12, 11 décembre 2026) ; lancé seul, il passe. Délai porté à 30 s pour
// tout le fichier, comme pour `tools/reference/test/liturgy/oracle-command.test.ts`.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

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
  return createTestConfig({
    repositoryUrl: pathToFileURL(sourceRoot).href,
    commit,
    publicSparseCheckoutPaths,
    privateSparseCheckoutPaths: PRIVATE_PATHS,
  });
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

  test('« .git » présent mais illisible : dépôt illisible, suppression conseillée', () => {
    const directory = createTemporaryDirectory();
    writeRepositoryFile(directory, '.git', 'gitdir: dossier-inexistant\n');
    const config = configFor(firstCommit);

    const state = inspectDivinumOfficiumCache(config, directory);

    expect(state).toEqual({ kind: 'notARepository' });
    expect(describeCacheProblem(state, config, directory)).toBe(
      `${directory} existe mais n'est pas un dépôt Git lisible. Supprime ce dossier, puis relance « npm run contenu:sources ».`,
    );
  });

  describe('Git absent du PATH', () => {
    /** Lance `action` avec un PATH réduit à un dossier vide : « git » ne se lance pas (ENOENT). */
    function runWithoutGit<T>(action: () => T): T {
      vi.stubEnv('PATH', createTemporaryDirectory());
      try {
        return action();
      } finally {
        vi.unstubAllEnvs();
      }
    }

    test('copie prête : Git introuvable, sans conseil de supprimer la copie', () => {
      runGit(sourceRoot, ['checkout', '--quiet', '--detach', firstCommit]);
      const config = configFor(firstCommit);

      const state = runWithoutGit(() => inspectDivinumOfficiumCache(config, sourceRoot));
      const message = describeCacheProblem(state, config, sourceRoot);

      expect(state).toEqual({ kind: 'gitNotFound' });
      expect(message).toBe(
        `Git introuvable : impossible de lire ${sourceRoot}. Installe Git (2.44 ou plus) ou ajoute-le au PATH, puis relance la même commande. Ne supprime pas ce dossier : il n'est pas en cause.`,
      );
      expect(() => runWithoutGit(() => ensureDivinumOfficiumCache(config, sourceRoot))).toThrow(
        /^Git introuvable : /,
      );
      expect(inspectDivinumOfficiumCache(config, sourceRoot)).toEqual({ kind: 'ready' });
    });

    test('copie absente : l’étape Git échoue avec le remède « Git introuvable », sans parler du réseau', () => {
      const cacheDirectory = createCacheDirectoryPath();
      let failure = '';

      try {
        runWithoutGit(() => ensureDivinumOfficiumCache(configFor(firstCommit), cacheDirectory));
      } catch (error) {
        failure = error instanceof Error ? error.message : String(error);
      }

      expect(failure).toMatch(/^Échec de l'étape « création du dépôt » : git /);
      expect(failure).toMatch(/\nGit introuvable\. Installe Git \(2\.44 ou plus\) ou ajoute-le au PATH/);
      expect(failure).not.toMatch(/réseau|[Ss]upprime/);
    });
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
    expect(describeCacheProblem(state, config, cacheDirectory, 'public')).toMatch(
      /il manque : web\/www\/missa\/Francais\. Lance « npm run contenu:sources » : il complète la copie/,
    );
  });
});

describe('copie publique incomplète', () => {
  test('un dossier public ajouté à la configuration : la copie est complétée sans rien supprimer', () => {
    writeRepositoryFile(sourceRoot, 'web/www/horas/Latin/Sancti/10-07.txt', '[Lectio1]\nLectio\n');
    const thirdCommit = commitAll('troisième');
    const cacheDirectory = createCacheDirectoryPath();
    ensureDivinumOfficiumCache(configFor(thirdCommit), cacheDirectory);
    const config = configFor(thirdCommit, [...PUBLIC_PATHS, '/web/www/horas/Latin/']);
    const announceDownload = vi.fn();

    expect(ensureDivinumOfficiumCache(config, cacheDirectory, { announceDownload })).toBe('completed');

    expect(announceDownload).toHaveBeenCalledWith(['/web/www/horas/Latin/']);
    expect(existsSync(join(cacheDirectory, 'web/www/horas/Latin/Sancti/10-07.txt'))).toBe(true);
    expect(existsSync(join(cacheDirectory, 'web/www/missa/Latin/Sancti/10-07.txt'))).toBe(true);
    expect(existsSync(join(cacheDirectory, 'web/www/missa/Francais'))).toBe(false);
    expect(inspectDivinumOfficiumCache(config, cacheDirectory)).toEqual({ kind: 'ready' });
  });
});

describe('divinumOfficiumConfigSchema', () => {
  function validate(overrides: Partial<DivinumOfficiumConfig>): string[] {
    const result = validateWithSchema(divinumOfficiumConfigSchema, createTestConfig(overrides));
    return result.success ? [] : result.problems;
  }

  test('le fichier du dépôt est valide : deux corpus, calendrier latin, règles de tri', () => {
    const config = readDivinumOfficiumConfig(DIVINUM_OFFICIUM_CONFIG_PATH);

    expect(config.corpora.map((corpus) => [corpus.languageFolder, corpus.language, corpus.sourceId])).toEqual(
      [
        ['Latin', 'la', 'do-latin'],
        ['Francais', 'fr', 'do-french'],
      ],
    );
    expect(config.calendarSourceId).toBe('do-latin');
    expect(config.exclusions.sectionNames.flatMap((group) => group.names)).toEqual(['Comment']);
    expect(config.exclusions.files.flatMap((group) => group.paths)).toContain('missa/Ordo/OrdoN');
  });

  test('gabarits des heures : lus par le seul corpus latin, dossier dans la copie publique', () => {
    const config = readDivinumOfficiumConfig(DIVINUM_OFFICIUM_CONFIG_PATH);

    expect(config.corpora.map(listLanguageIndependentFolders)).toEqual([
      [{ domain: 'horas', folder: 'Ordinarium' }],
      [],
    ]);
    expect(config.publicSparseCheckoutPaths).toContain('/web/www/horas/Ordinarium/');
  });

  test('dossier hors langue : mal formé, lu deux fois ou lu aussi par includedFolders, refusé', () => {
    const latin = { languageFolder: 'Latin', language: 'la', sourceId: 'do-latin' };
    const french = { languageFolder: 'Francais', language: 'fr', sourceId: 'do-french' };
    const folders = ['horas/Ordinarium'];

    expect(validate({ corpora: [{ ...latin, languageIndependentFolders: folders }, french] })).toEqual([]);
    // Un dossier sans langue lu par deux corpus entrerait deux fois : en latin, puis en français.
    expect(
      validate({
        corpora: [
          { ...latin, languageIndependentFolders: folders },
          { ...french, languageIndependentFolders: folders },
        ],
      }),
    ).toEqual([
      expect.stringMatching(
        /^corpora\.1\.languageIndependentFolders\.0 : dossier hors langue lu deux fois : horas\/Ordinarium$/,
      ),
    ]);
    expect(validate({ corpora: [{ ...latin, languageIndependentFolders: ['horas/Psalterium'] }] })).toEqual([
      expect.stringMatching(
        /^corpora\.0\.languageIndependentFolders\.0 : dossier hors langue déjà lu par includedFolders : horas\/Psalterium$/,
      ),
    ]);
    const malformed = ['Ordinarium', 'horas/Ordinarium/Laudes', 'horas/Laudes.txt'];
    expect(validate({ corpora: [{ ...latin, languageIndependentFolders: malformed }] })).toEqual(
      malformed.map((_, index) =>
        expect.stringMatching(
          new RegExp(`^corpora\\.0\\.languageIndependentFolders\\.${index} : dossier attendu sous la forme`),
        ),
      ),
    );
  });

  test('configuration de test valide', () => {
    expect(validate({})).toEqual([]);
  });

  test('isContentPath : domaine connu, « / », sans « .txt »', () => {
    expect(isContentPath('missa/Ordo/OrdoN')).toBe(true);
    expect(isContentPath('horas/Sancti/04-23')).toBe(true);
    expect(isContentPath('missa/Ordo/OrdoN.txt')).toBe(false);
    expect(isContentPath(String.raw`missa\Ordo\OrdoN`)).toBe(false);
    expect(isContentPath('Ordo/OrdoN')).toBe(false);
    expect(isContentPath('missa')).toBe(false);
  });

  test('chemins refusés : « .txt », antislash, domaine inconnu', () => {
    const problems = validate({
      exclusions: {
        files: [{ reason: 'Test.', paths: ['missa/Ordo/OrdoN.txt', String.raw`missa\Ordo\Ordo67`] }],
        sectionNames: [],
        sections: [{ reason: 'Test.', path: 'officium/Sancti/04-23', section: 'Lectio94' }],
      },
    });

    expect(problems).toHaveLength(3);
    expect(problems[0]).toMatch(/^exclusions\.files\.0\.paths\.0 : chemin attendu/);
    expect(problems[1]).toMatch(/^exclusions\.files\.0\.paths\.1 : chemin attendu/);
    expect(problems[2]).toMatch(/^exclusions\.sections\.0\.path : chemin attendu/);
  });

  test('doublons refusés : fichier, nom de section, section', () => {
    const problems = validate({
      exclusions: {
        files: [
          { reason: 'Premier groupe.', paths: ['missa/Ordo/OrdoN'] },
          { reason: 'Second groupe.', paths: ['missa/Ordo/OrdoN'] },
        ],
        sectionNames: [{ reason: 'Test.', names: ['Comment', 'Comment'] }],
        sections: [
          { reason: 'Test.', path: 'horas/Sancti/04-23', section: 'Lectio94' },
          { reason: 'Autre raison.', path: 'horas/Sancti/04-23', section: 'Lectio94' },
        ],
      },
    });

    expect(problems).toEqual([
      expect.stringMatching(
        /^exclusions\.files\.1\.paths\.0 : fichier exclu deux fois : missa\/Ordo\/OrdoN$/,
      ),
      expect.stringMatching(
        /^exclusions\.sectionNames\.0\.names\.1 : nom de section exclu deux fois : « Comment »$/,
      ),
      expect.stringMatching(
        /^exclusions\.sections\.1 : section exclue deux fois : horas\/Sancti\/04-23 \[Lectio94\]$/,
      ),
    ]);
  });

  test('deux corpus de même langue admis ; une fiche pour deux corpus refusée', () => {
    expect(
      validate({
        corpora: [
          { languageFolder: 'Latin', language: 'la', sourceId: 'do-latin' },
          { languageFolder: 'Latin-Bea', language: 'la', sourceId: 'autre-latin' },
        ],
      }),
    ).toEqual([]);
    expect(
      validate({
        corpora: [
          { languageFolder: 'Latin', language: 'la', sourceId: 'do-latin' },
          { languageFolder: 'Latin-Bea', language: 'la', sourceId: 'do-latin' },
        ],
      }),
    ).toEqual([expect.stringMatching(/^corpora\.1\.sourceId : fiche utilisée par deux corpus : do-latin$/)]);
  });

  test('raison vide et champ inconnu refusés', () => {
    const problems = validate({
      exclusions: {
        files: [{ reason: '  ', paths: ['missa/Ordo/OrdoN'] }],
        sectionNames: [],
        sections: [],
      },
      ...({ extra: true } as Partial<DivinumOfficiumConfig>),
    });

    expect(problems).toHaveLength(2);
    expect(problems.some((problem) => problem.startsWith('exclusions.files.0.reason : '))).toBe(true);
  });
});
