/**
 * Copie locale de Divinum Officium, au commit épinglé dans divinum-officium.json.
 *
 * La copie est un dépôt superficiel (« --depth=1 ») et partiel (« --filter=blob:none »), limité
 * par sparse-checkout (mode « no-cone ») aux dossiers utiles. Seuls les arbres du commit épinglé
 * et les fichiers des dossiers retenus sont téléchargés.
 *
 * Deux jeux de dossiers :
 * - public : latin, tables, crédits, moteur Perl, licence. Récupéré par défaut, et en CI ;
 * - privé : le français, aux droits non clarifiés. Récupéré seulement sur demande (« --prive »).
 *
 * Piège : la copie garde Divinum Officium comme « promisor remote ». Une commande Git qui lit un
 * fichier absent de la copie le télécharge sans prévenir. Les lectures de ce module passent donc
 * GIT_NO_LAZY_FETCH=1 (Git 2.44 ou plus) ; à la main : « git --no-lazy-fetch … ».
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';

const GIT_COMMIT_PATTERN = /^[0-9a-f]{40}$/;

/** Motif sparse-checkout « no-cone » ancré à la racine : « /dossier/ » ou « /fichier ». */
const SPARSE_PATTERN = /^\/[^\\*?[\]!]+$/;

const sparsePathsSchema = z.array(
  z.string().regex(SPARSE_PATTERN, {
    error: 'motif attendu sous la forme « /dossier/ » ou « /fichier », sans joker',
  }),
);

/** Contenu de divinum-officium.json. */
export const divinumOfficiumConfigSchema = z.strictObject({
  /** Dépôt à cloner. */
  repositoryUrl: z.url(),
  /** Empreinte complète du commit épinglé. */
  commit: z.string().regex(GIT_COMMIT_PATTERN, {
    error: 'empreinte complète attendue : 40 caractères hexadécimaux en minuscules',
  }),
  /** Dossiers et fichiers publics, toujours récupérés. Ancrés à la racine du dépôt. */
  publicSparseCheckoutPaths: sparsePathsSchema.min(1),
  /** Dossiers aux droits non clarifiés, récupérés seulement pour la base privée. */
  privateSparseCheckoutPaths: sparsePathsSchema,
});

/** Configuration de la copie de Divinum Officium. */
export type DivinumOfficiumConfig = z.infer<typeof divinumOfficiumConfigSchema>;

/** Usage de la copie : base publique (latin seul), ou base privée (avec le français). */
export type DivinumOfficiumScope = 'public' | 'private';

/** État de la copie locale, par rapport à la configuration. */
export type DivinumOfficiumCacheState =
  | { kind: 'absent' }
  | { kind: 'ready' }
  | { kind: 'notARepository' }
  | { kind: 'wrongCommit'; checkedOutCommit: string }
  | { kind: 'modified'; changes: string[] }
  | { kind: 'incomplete'; missingPaths: string[] };

/** Ce que `ensureDivinumOfficiumCache` a fait. */
export type CacheOutcome = 'alreadyPresent' | 'cloned' | 'completed';

/** Options de `ensureDivinumOfficiumCache`. */
export type EnsureCacheOptions = {
  /** `public` par défaut : le français n'est pas récupéré. */
  scope?: DivinumOfficiumScope;
  /** Appelée juste avant un téléchargement, avec les dossiers demandés. */
  announceDownload?: (sparsePaths: string[]) => void;
};

/** Nombre maximal de changements cités dans un message. */
const MAX_LISTED_CHANGES = 10;

/**
 * Lit et valide divinum-officium.json.
 * @param configPath Chemin du fichier.
 * @throws Error en français si le fichier est illisible ou invalide.
 */
export function readDivinumOfficiumConfig(configPath: string): DivinumOfficiumConfig {
  const result = validateWithSchema(
    divinumOfficiumConfigSchema,
    JSON.parse(readFileSync(configPath, 'utf8')),
  );
  if (!result.success) {
    throw new Error(`Configuration invalide (${configPath}) :\n- ${result.problems.join('\n- ')}`);
  }
  return result.data;
}

/**
 * Dossiers à récupérer pour un usage donné.
 * @param config Configuration lue dans divinum-officium.json.
 * @param scope `public` : dossiers publics ; `private` : dossiers publics et privés.
 */
export function selectSparseCheckoutPaths(
  config: DivinumOfficiumConfig,
  scope: DivinumOfficiumScope,
): string[] {
  return scope === 'private'
    ? [...config.publicSparseCheckoutPaths, ...config.privateSparseCheckoutPaths]
    : [...config.publicSparseCheckoutPaths];
}

/** Lecture sans effet de bord : ni téléchargement implicite, ni écriture de l'index. */
function readGitOutput(args: string[], workingDirectory: string): string {
  return execFileSync('git', args, {
    cwd: workingDirectory,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_OPTIONAL_LOCKS: '0' },
  });
}

/**
 * Lance une étape Git qui peut télécharger, en montrant sa progression.
 * @throws Error en français : étape, commande, remède.
 */
function runGitStep(step: string, args: string[], remedy: string): void {
  try {
    execFileSync('git', args, { stdio: ['ignore', 'inherit', 'inherit'] });
  } catch {
    throw new Error(`Échec de l'étape « ${step} » : git ${args.join(' ')}\n${remedy}`);
  }
}

function readCheckedOutCommit(cacheDirectory: string): string | null {
  try {
    return readGitOutput(['rev-parse', 'HEAD'], cacheDirectory).trim();
  } catch {
    return null;
  }
}

/** Fichiers modifiés, supprimés ou ajoutés dans la copie, au format de « git status --porcelain ». */
function readWorkingTreeChanges(cacheDirectory: string): string[] | null {
  try {
    const output = readGitOutput(['status', '--porcelain', '--untracked-files=all'], cacheDirectory);
    return output.split('\n').filter((line) => line.trim() !== '');
  } catch {
    return null;
  }
}

/** « /web/www/Tabulae/ » devient « web/www/Tabulae ». */
function toWorkingTreePath(sparsePattern: string): string {
  return sparsePattern.replace(/^\//, '').replace(/\/$/, '');
}

/**
 * Compare la copie locale à la configuration, sans rien modifier ni télécharger.
 * @param config Configuration lue dans divinum-officium.json.
 * @param cacheDirectory Dossier de la copie (.cache/divinum-officium).
 * @param scope Dossiers exigés : publics seulement (par défaut), ou publics et privés.
 */
export function inspectDivinumOfficiumCache(
  config: DivinumOfficiumConfig,
  cacheDirectory: string,
  scope: DivinumOfficiumScope = 'public',
): DivinumOfficiumCacheState {
  if (!existsSync(cacheDirectory)) return { kind: 'absent' };
  // Sans « .git » ici, Git remonterait jusqu'au dépôt Vigilia et lirait son commit à lui.
  if (!existsSync(join(cacheDirectory, '.git'))) return { kind: 'notARepository' };
  const checkedOutCommit = readCheckedOutCommit(cacheDirectory);
  if (checkedOutCommit === null) return { kind: 'notARepository' };
  if (checkedOutCommit !== config.commit) return { kind: 'wrongCommit', checkedOutCommit };
  // Un fichier modifié à la main entrerait dans la base sans que le commit épinglé le dise.
  const changes = readWorkingTreeChanges(cacheDirectory);
  if (changes === null) return { kind: 'notARepository' };
  if (changes.length > 0) return { kind: 'modified', changes };
  const missingPaths = selectSparseCheckoutPaths(config, scope)
    .map(toWorkingTreePath)
    .filter((path) => !existsSync(join(cacheDirectory, path)));
  return missingPaths.length > 0 ? { kind: 'incomplete', missingPaths } : { kind: 'ready' };
}

function isOnlyPrivatePathsMissing(missingPaths: string[], config: DivinumOfficiumConfig): boolean {
  const privatePaths = config.privateSparseCheckoutPaths.map(toWorkingTreePath);
  return missingPaths.every((path) => privatePaths.includes(path));
}

/**
 * Explique en français pourquoi la copie n'est pas utilisable, et quoi faire.
 * @param scope Usage voulu : il change le remède si seul le français manque.
 * @returns `null` si la copie est prête.
 */
export function describeCacheProblem(
  state: DivinumOfficiumCacheState,
  config: DivinumOfficiumConfig,
  cacheDirectory: string,
  scope: DivinumOfficiumScope = 'public',
): string | null {
  const remedy = 'Supprime ce dossier, puis relance « npm run contenu:sources ».';
  switch (state.kind) {
    case 'ready':
      return null;
    case 'absent':
      return scope === 'private'
        ? `Copie de Divinum Officium absente (${cacheDirectory}). Lance « npm run contenu:sources -- --prive ».`
        : `Copie de Divinum Officium absente (${cacheDirectory}). Lance « npm run contenu:sources ».`;
    case 'notARepository':
      return `${cacheDirectory} existe mais n'est pas un dépôt Git lisible. ${remedy}`;
    case 'wrongCommit':
      return `${cacheDirectory} est au commit ${state.checkedOutCommit}, alors que divinum-officium.json épingle ${config.commit}. ${remedy}`;
    case 'modified': {
      const listed = state.changes.slice(0, MAX_LISTED_CHANGES).join(' ; ');
      const more =
        state.changes.length > MAX_LISTED_CHANGES
          ? ` (et ${state.changes.length - MAX_LISTED_CHANGES} autres)`
          : '';
      return `${cacheDirectory} a été modifiée à la main : ${listed}${more}. ${remedy}`;
    }
    case 'incomplete':
      if (scope === 'private' && isOnlyPrivatePathsMissing(state.missingPaths, config)) {
        return `${cacheDirectory} n'a pas le français (${state.missingPaths.join(', ')}). Lance « npm run contenu:sources -- --prive ».`;
      }
      return `${cacheDirectory} est au bon commit, mais il manque : ${state.missingPaths.join(', ')}. ${remedy}`;
  }
}

/**
 * Récupère le commit épinglé dans un dépôt neuf, sans historique ni fichier hors des dossiers retenus.
 * Les fins de ligne restent celles du dépôt (« core.autocrlf=false »), sur tous les systèmes.
 */
function fetchDivinumOfficium(
  config: DivinumOfficiumConfig,
  cacheDirectory: string,
  sparsePaths: string[],
): void {
  const remedy = `Vérifie le réseau, puis supprime ${cacheDirectory} et relance « npm run contenu:sources ».`;
  const inCache = ['-C', cacheDirectory];
  mkdirSync(cacheDirectory, { recursive: true });
  runGitStep(
    'création du dépôt',
    ['-c', 'init.defaultBranch=master', 'init', '--quiet', cacheDirectory],
    remedy,
  );
  runGitStep('configuration', [...inCache, 'config', 'core.autocrlf', 'false'], remedy);
  runGitStep('dépôt source', [...inCache, 'remote', 'add', 'origin', config.repositoryUrl], remedy);
  runGitStep(
    'choix des dossiers',
    [...inCache, 'sparse-checkout', 'set', '--no-cone', ...sparsePaths],
    remedy,
  );
  runGitStep(
    'téléchargement du commit épinglé',
    [...inCache, 'fetch', '--depth=1', '--filter=blob:none', '--no-tags', 'origin', config.commit],
    remedy,
  );
  runGitStep('extraction des fichiers', [...inCache, 'checkout', '--detach', config.commit], remedy);
}

/** Ajoute des dossiers à une copie prête : Git télécharge leurs fichiers à l'extraction. */
function addSparsePaths(cacheDirectory: string, sparsePaths: string[]): void {
  const remedy = `Vérifie le réseau, puis supprime ${cacheDirectory} et relance « npm run contenu:sources -- --prive ».`;
  runGitStep('ajout des dossiers', ['-C', cacheDirectory, 'sparse-checkout', 'add', ...sparsePaths], remedy);
}

function throwIfStillUnusable(
  config: DivinumOfficiumConfig,
  cacheDirectory: string,
  scope: DivinumOfficiumScope,
): void {
  const state = inspectDivinumOfficiumCache(config, cacheDirectory, scope);
  const problem = describeCacheProblem(state, config, cacheDirectory, scope);
  if (problem !== null) throw new Error(`Téléchargement terminé, mais la copie ne convient pas. ${problem}`);
}

/**
 * Garantit une copie de Divinum Officium au commit épinglé.
 * Ne fait rien si elle est déjà prête. Télécharge si le dossier est absent, ou, pour la base
 * privée, si seul le français manque. Ne supprime jamais rien.
 * @param config Configuration lue dans divinum-officium.json.
 * @param cacheDirectory Dossier de la copie (.cache/divinum-officium).
 * @param options Usage (`public` par défaut) et annonce du téléchargement.
 * @throws Error en français si le dossier existe mais ne convient pas, ou si Git échoue.
 */
export function ensureDivinumOfficiumCache(
  config: DivinumOfficiumConfig,
  cacheDirectory: string,
  options: EnsureCacheOptions = {},
): CacheOutcome {
  const scope = options.scope ?? 'public';
  const announceDownload = options.announceDownload ?? (() => {});
  const state = inspectDivinumOfficiumCache(config, cacheDirectory, scope);
  if (state.kind === 'ready') return 'alreadyPresent';
  if (state.kind === 'absent') {
    const sparsePaths = selectSparseCheckoutPaths(config, scope);
    announceDownload(sparsePaths);
    fetchDivinumOfficium(config, cacheDirectory, sparsePaths);
    throwIfStillUnusable(config, cacheDirectory, scope);
    return 'cloned';
  }
  if (
    state.kind === 'incomplete' &&
    scope === 'private' &&
    isOnlyPrivatePathsMissing(state.missingPaths, config)
  ) {
    announceDownload(config.privateSparseCheckoutPaths);
    addSparsePaths(cacheDirectory, config.privateSparseCheckoutPaths);
    throwIfStillUnusable(config, cacheDirectory, scope);
    return 'completed';
  }
  throw new Error(describeCacheProblem(state, config, cacheDirectory, scope) ?? 'Copie inutilisable.');
}
