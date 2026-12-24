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
 * Le même fichier divinum-officium.json décrit aussi la construction : corpus lus, dossiers,
 * fiche du calendrier et règles de tri du contenu (ADR 0007, section 4).
 *
 * Piège : la copie garde Divinum Officium comme « promisor remote ». Une commande Git qui lit un
 * fichier absent de la copie le télécharge sans prévenir. Les lectures de ce module passent donc
 * GIT_NO_LAZY_FETCH=1 (Git 2.44 ou plus) ; à la main : « git --no-lazy-fetch … ».
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SOURCE_ID_PATTERN,
  TEXT_DOMAINS,
  isRepositoryRelativePath,
  validateWithSchema,
  type TextDomain,
} from '@vigilia/content-schema';
import * as z from 'zod';

const GIT_COMMIT_PATTERN = /^[0-9a-f]{40}$/;

/** Motif sparse-checkout « no-cone » ancré à la racine : « /dossier/ » ou « /fichier ». */
const SPARSE_PATTERN = /^\/[^\\*?[\]!]+$/;

const sparsePathsSchema = z.array(
  z.string().regex(SPARSE_PATTERN, {
    error: 'motif attendu sous la forme « /dossier/ » ou « /fichier », sans joker',
  }),
);

const nonEmptyText = () => z.string().trim().min(1);

/** Domaine en tête d'un chemin de contenu : « missa/ » ou « horas/ ». */
const CONTENT_PATH_DOMAIN_PATTERN = new RegExp(`^(?:${TEXT_DOMAINS.join('|')})/`);

/**
 * Dit si un chemin désigne un fichier de Divinum Officium au format « domaine/chemin » :
 * « missa/Ordo/OrdoN », « horas/Sancti/04-23 ». Avec « / », sans « .txt », sensible à la casse.
 * @param path Chemin à contrôler.
 */
export function isContentPath(path: string): boolean {
  return (
    CONTENT_PATH_DOMAIN_PATTERN.test(path) &&
    isRepositoryRelativePath(path) &&
    path.split('/').length >= 2 &&
    !/\.txt$/i.test(path)
  );
}

const contentPathSchema = z.string().refine(isContentPath, {
  error: 'chemin attendu sous la forme « missa/Dossier/Fichier » ou « horas/… », avec « / », sans « .txt »',
});

/** Dossier hors du dossier de langue : « domaine/dossier », un seul niveau (« horas/Ordinarium »). */
const languageIndependentFolderSchema = z
  .string()
  .refine((path) => isContentPath(path) && path.split('/').length === 2, {
    error: 'dossier attendu sous la forme « horas/Dossier » ou « missa/Dossier », un seul niveau',
  });

/** Nom de section : au moins un caractère, sans « trim » (une section s'appelle « [ ] »). */
const sectionNameSchema = z.string().min(1);

const corpusSchema = z.strictObject({
  /** Dossier de langue de Divinum Officium (« Latin », « Francais »). */
  languageFolder: z.string().regex(/^[A-Za-z-]+$/, {
    error: 'nom de dossier attendu en lettres et tirets (ex. Latin)',
  }),
  /** Code de langue écrit dans la base (« la », « fr »). */
  language: z.string().regex(/^[a-z]{2,3}$/, { error: 'code de langue attendu (ex. la, fr)' }),
  /** Fiche de la source (content/sources/<id>.json). */
  sourceId: z.string().regex(SOURCE_ID_PATTERN, {
    error: 'identifiant de fiche attendu en minuscules, chiffres et tirets (ex. do-latin)',
  }),
  /** Facultatif : de `includedFolders`, seuls ces fichiers, ou ceux placés dessous, sont lus. */
  includedPaths: z.array(contentPathSchema).min(1).optional(),
  /**
   * Facultatif : dossiers que Divinum Officium range **hors** du dossier de langue
   * (web/www/horas/Ordinarium, et non web/www/horas/Latin/Ordinarium), lus en plus pour ce corpus.
   * Fichiers sans en-tête de section, gardés bruts : lignes et conditions telles quelles. Un dossier
   * n'appartient qu'à un corpus : ses textes entrent une seule fois, sous sa langue et sa fiche.
   */
  languageIndependentFolders: z.array(languageIndependentFolderSchema).min(1).optional(),
});

const folderListSchema = z
  .array(z.string().regex(/^[^/\\]+$/, { error: 'nom de dossier attendu, sans « / »' }))
  .min(1);

const exclusionsSchema = z.strictObject({
  /** Fichiers entiers exclus. */
  files: z.array(z.strictObject({ reason: nonEmptyText(), paths: z.array(contentPathSchema).min(1) })),
  /** Sections exclues dans tous les fichiers, par leur nom exact. */
  sectionNames: z.array(z.strictObject({ reason: nonEmptyText(), names: z.array(sectionNameSchema).min(1) })),
  /** Sections exclues d'un fichier, toutes variantes comprises. */
  sections: z.array(
    z.strictObject({ reason: nonEmptyText(), path: contentPathSchema, section: sectionNameSchema }),
  ),
});

type DuplicateCheck = {
  values: string[];
  describe: (value: string) => string;
  path: (index: number) => (string | number)[];
};

function addDuplicateIssues(check: DuplicateCheck, context: z.core.$RefinementCtx): void {
  const seen = new Set<string>();
  check.values.forEach((value, index) => {
    if (seen.has(value)) {
      context.addIssue({ code: 'custom', path: check.path(index), message: check.describe(value) });
    }
    seen.add(value);
  });
}

/** Champs de divinum-officium.json, avant le contrôle des doublons. */
const divinumOfficiumConfigFieldsSchema = z.strictObject({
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
  /** Corpus lus par la construction, dans cet ordre : dossier de langue, langue, fiche. */
  corpora: z.array(corpusSchema).min(1),
  /**
   * Fiche du calendrier (Tabulae/Kalendaria) et des remplacements du temporal
   * (Tabulae/Tempora/Generale.txt, schéma 2) : elle doit être retenue par la construction.
   */
  calendarSourceId: z.string().regex(SOURCE_ID_PATTERN, {
    error: 'identifiant de fiche attendu en minuscules, chiffres et tirets (ex. do-latin)',
  }),
  /** Dossiers lus dans chaque domaine, dans cet ordre. */
  includedFolders: z.strictObject({ missa: folderListSchema, horas: folderListSchema }),
  /** Règles de tri du contenu (ADR 0007, section 4). */
  exclusions: exclusionsSchema,
});

/** Champs de divinum-officium.json. */
type DivinumOfficiumConfigFields = z.infer<typeof divinumOfficiumConfigFieldsSchema>;

/**
 * Dossiers hors langue : un dossier lu deux fois, par un corpus ou par deux, ou lu aussi par
 * `includedFolders` (le fichier aurait la même clé dans la base).
 */
function addLanguageIndependentFolderIssues(
  config: DivinumOfficiumConfigFields,
  context: z.core.$RefinementCtx,
): void {
  const entries = config.corpora.flatMap((corpus, corpusIndex) =>
    (corpus.languageIndependentFolders ?? []).map((path, index) => ({
      path,
      location: ['corpora', corpusIndex, 'languageIndependentFolders', index],
    })),
  );
  addDuplicateIssues(
    {
      values: entries.map((entry) => entry.path),
      describe: (path) => `dossier hors langue lu deux fois : ${path}`,
      path: (index) => entries[index]!.location,
    },
    context,
  );
  const includedFolders = new Set(
    TEXT_DOMAINS.flatMap((domain) => config.includedFolders[domain].map((folder) => `${domain}/${folder}`)),
  );
  for (const { path, location } of entries) {
    if (!includedFolders.has(path)) continue;
    context.addIssue({
      code: 'custom',
      path: location,
      message: `dossier hors langue déjà lu par includedFolders : ${path}`,
    });
  }
}

/** Doublons dans les corpus : fiche utilisée deux fois, chemin cité deux fois. */
function addCorpusDuplicateIssues(config: DivinumOfficiumConfigFields, context: z.core.$RefinementCtx): void {
  addDuplicateIssues(
    {
      values: config.corpora.map((corpus) => corpus.sourceId),
      describe: (sourceId) => `fiche utilisée par deux corpus : ${sourceId}`,
      path: (index) => ['corpora', index, 'sourceId'],
    },
    context,
  );
  config.corpora.forEach((corpus, corpusIndex) =>
    addDuplicateIssues(
      {
        values: corpus.includedPaths ?? [],
        describe: (path) => `chemin cité deux fois : ${path}`,
        path: (index) => ['corpora', corpusIndex, 'includedPaths', index],
      },
      context,
    ),
  );
}

/** Doublons dans les règles de tri : fichier ou nom de section exclus deux fois. */
function addExclusionDuplicateIssues(
  config: DivinumOfficiumConfigFields,
  context: z.core.$RefinementCtx,
): void {
  const filePaths = config.exclusions.files.flatMap((group, groupIndex) =>
    group.paths.map((path, index) => ({
      path,
      location: ['exclusions', 'files', groupIndex, 'paths', index],
    })),
  );
  addDuplicateIssues(
    {
      values: filePaths.map((entry) => entry.path),
      describe: (path) => `fichier exclu deux fois : ${path}`,
      path: (index) => filePaths[index]!.location,
    },
    context,
  );
  const names = config.exclusions.sectionNames.flatMap((group, groupIndex) =>
    group.names.map((name, index) => ({
      name,
      location: ['exclusions', 'sectionNames', groupIndex, 'names', index],
    })),
  );
  addDuplicateIssues(
    {
      values: names.map((entry) => entry.name),
      describe: (name) => `nom de section exclu deux fois : « ${name} »`,
      path: (index) => names[index]!.location,
    },
    context,
  );
}

/** Doublons dans les règles « sections » : la même section exclue deux fois. */
function addSectionDuplicateIssues(
  config: DivinumOfficiumConfigFields,
  context: z.core.$RefinementCtx,
): void {
  addDuplicateIssues(
    {
      values: config.exclusions.sections.map((entry) => JSON.stringify([entry.path, entry.section])),
      describe: (value) => {
        const [path, section] = JSON.parse(value) as [string, string];
        return `section exclue deux fois : ${path} [${section}]`;
      },
      path: (index) => ['exclusions', 'sections', index],
    },
    context,
  );
}

/** Contenu de divinum-officium.json. */
export const divinumOfficiumConfigSchema = divinumOfficiumConfigFieldsSchema.superRefine(
  (config, context) => {
    addCorpusDuplicateIssues(config, context);
    addLanguageIndependentFolderIssues(config, context);
    addExclusionDuplicateIssues(config, context);
    addSectionDuplicateIssues(config, context);
  },
);

/** Configuration de la copie de Divinum Officium et de la construction. */
export type DivinumOfficiumConfig = z.infer<typeof divinumOfficiumConfigSchema>;

/** Un corpus : un dossier de langue de Divinum Officium, lu pour une fiche. */
export type DivinumOfficiumCorpusConfig = DivinumOfficiumConfig['corpora'][number];

/** Un dossier hors du dossier de langue : web/www/<domaine>/<dossier>. */
export type LanguageIndependentFolder = { domain: TextDomain; folder: string };

/**
 * Dossiers hors langue d'un corpus (`languageIndependentFolders`), dans l'ordre de la configuration.
 * @param corpus Corpus de divinum-officium.json.
 */
export function listLanguageIndependentFolders(
  corpus: DivinumOfficiumCorpusConfig,
): LanguageIndependentFolder[] {
  return (corpus.languageIndependentFolders ?? []).map((path) => {
    // Chemin validé : « domaine/dossier », domaine connu.
    const [domain, folder] = path.split('/') as [TextDomain, string];
    return { domain, folder };
  });
}

/** Règles de tri du contenu, telles que divinum-officium.json les donne. */
export type ContentExclusions = DivinumOfficiumConfig['exclusions'];

/** Usage de la copie : base publique (latin seul), ou base privée (avec le français). */
export type DivinumOfficiumScope = 'public' | 'private';

/**
 * État de la copie locale, par rapport à la configuration. `gitNotFound` : la commande « git »
 * n'a pas pu être lancée ; la copie n'est pas en cause. `notARepository` : Git a été lancé, mais
 * le dossier n'est pas un dépôt lisible.
 */
export type DivinumOfficiumCacheState =
  | { kind: 'absent' }
  | { kind: 'ready' }
  | { kind: 'gitNotFound' }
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

/** Remède quand la commande « git » ne se lance pas : ni suppression, ni téléchargement. */
const GIT_NOT_FOUND_REMEDY =
  'Installe Git (2.44 ou plus) ou ajoute-le au PATH, puis relance la même commande.';

/**
 * Dit si une erreur de lancement vient d'un programme introuvable (« spawn git ENOENT ») : Git
 * absent du PATH. Le dossier de travail existe toujours ici (vérifié avant chaque lecture).
 * @param error Erreur levée par `execFileSync`.
 */
function isCommandNotFound(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** Résultat d'une lecture Git : la sortie, ou la cause de l'échec. */
type GitReading = { output: string } | { failure: 'gitNotFound' | 'notARepository' };

/** Lecture sans effet de bord : ni téléchargement implicite, ni écriture de l'index. */
function readGitOutput(args: string[], workingDirectory: string): GitReading {
  try {
    const output = execFileSync('git', args, {
      cwd: workingDirectory,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_OPTIONAL_LOCKS: '0' },
    });
    return { output };
  } catch (error) {
    return { failure: isCommandNotFound(error) ? 'gitNotFound' : 'notARepository' };
  }
}

/**
 * Lance une étape Git qui peut télécharger, en montrant sa progression.
 * @throws Error en français : étape, commande, remède (celui de Git absent si « git » ne se lance pas).
 */
function runGitStep(step: string, args: string[], remedy: string): void {
  try {
    execFileSync('git', args, { stdio: ['ignore', 'inherit', 'inherit'] });
  } catch (error) {
    const cause = isCommandNotFound(error) ? `Git introuvable. ${GIT_NOT_FOUND_REMEDY}` : remedy;
    throw new Error(`Échec de l'étape « ${step} » : git ${args.join(' ')}\n${cause}`);
  }
}

/** Fichiers modifiés, supprimés ou ajoutés, au format de « git status --porcelain ». */
function parseWorkingTreeChanges(statusOutput: string): string[] {
  return statusOutput.split('\n').filter((line) => line.trim() !== '');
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
  const head = readGitOutput(['rev-parse', 'HEAD'], cacheDirectory);
  if ('failure' in head) return { kind: head.failure };
  const checkedOutCommit = head.output.trim();
  if (checkedOutCommit !== config.commit) return { kind: 'wrongCommit', checkedOutCommit };
  // Un fichier modifié à la main entrerait dans la base sans que le commit épinglé le dise.
  const status = readGitOutput(['status', '--porcelain', '--untracked-files=all'], cacheDirectory);
  if ('failure' in status) return { kind: status.failure };
  const changes = parseWorkingTreeChanges(status.output);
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

/** Motifs sparse-checkout des dossiers absents de la copie. */
function selectMissingSparsePaths(
  config: DivinumOfficiumConfig,
  scope: DivinumOfficiumScope,
  missingPaths: string[],
): string[] {
  return selectSparseCheckoutPaths(config, scope).filter((pattern) =>
    missingPaths.includes(toWorkingTreePath(pattern)),
  );
}

/** Commande qui récupère la copie pour un usage donné. */
function describeFetchCommand(scope: DivinumOfficiumScope): string {
  return scope === 'private' ? '« npm run contenu:sources -- --prive »' : '« npm run contenu:sources »';
}

/**
 * Explique en français pourquoi la copie n'est pas utilisable, et quoi faire.
 * @param state État de la copie (`inspectDivinumOfficiumCache`).
 * @param config divinum-officium.json validé : commit épinglé.
 * @param cacheDirectory Dossier de la copie, cité dans le message.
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
    case 'gitNotFound':
      return `Git introuvable : impossible de lire ${cacheDirectory}. ${GIT_NOT_FOUND_REMEDY} Ne supprime pas ce dossier : il n'est pas en cause.`;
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
      return `${cacheDirectory} est au bon commit, mais il manque : ${state.missingPaths.join(', ')}. Lance ${describeFetchCommand(scope)} : il complète la copie sans rien supprimer.`;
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

/** Ajoute des dossiers à une copie au bon commit : Git télécharge leurs fichiers à l'extraction. */
function addSparsePaths(cacheDirectory: string, sparsePaths: string[], scope: DivinumOfficiumScope): void {
  const remedy = `Vérifie le réseau, puis relance ${describeFetchCommand(scope)}. Si l'échec persiste, supprime ${cacheDirectory} et relance la même commande.`;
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
 * Ne fait rien si elle est déjà prête. Télécharge si le dossier est absent. Complète par
 * « git sparse-checkout add » une copie au bon commit, non modifiée, à qui manquent des dossiers
 * (publics, ou le français pour la base privée). Ne supprime jamais rien.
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
  if (state.kind === 'incomplete') {
    const missingSparsePaths = selectMissingSparsePaths(config, scope, state.missingPaths);
    announceDownload(missingSparsePaths);
    addSparsePaths(cacheDirectory, missingSparsePaths, scope);
    throwIfStillUnusable(config, cacheDirectory, scope);
    return 'completed';
  }
  throw new Error(describeCacheProblem(state, config, cacheDirectory, scope) ?? 'Copie inutilisable.');
}
