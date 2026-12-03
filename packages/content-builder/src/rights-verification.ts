/**
 * Contrôles de droits lancés par « npm run verifier-droits » (src/verifier-droits.ts).
 *
 * 1. Chaque fiche de content/sources est valide et complète.
 * 2. Aucun fichier suivi ou ajoutable par Git n'est une base (nom ou en-tête SQLite),
 *    ni sous content/private/, content/build/ ou .cache/.
 * 3. Sous content/, seules les fiches content/sources/*.json sont admises.
 * 4. Chaque média suivi ou ajoutable (extension connue, ou fichier binaire) est déclaré dans
 *    content/sources/actifs.json, avec un statut publiable et la bonne empreinte SHA-256.
 * 5. Si content/build/public.sqlite existe : seulement des textes latins de sources publiables.
 * 6. Si package-lock.json existe : aucune dépendance sous GPL, AGPL ou LGPL sans autre option.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  ASSET_MANIFEST_FILE_NAME,
  DECLARED_MEDIA_EXTENSIONS,
  PUBLIC_DATABASE_LANGUAGES,
  isPublishableRightsStatus,
  validateAssetManifest,
  type DeclaredAsset,
  type TextSource,
} from '@vigilia/content-schema';
import { checkDependencyLicenses } from './dependency-licenses.ts';
import {
  BUILD_CONTENT_DIRECTORY,
  CACHE_DIRECTORY,
  PRIVATE_CONTENT_DIRECTORY,
  resolveContentPaths,
} from './paths.ts';
import { readTextSourceFiles } from './text-sources.ts';

const MANIFEST_LABEL = `content/sources/${ASSET_MANIFEST_FILE_NAME}`;
const PUBLIC_DATABASE_LABEL = 'content/build/public.sqlite';

/** Bases SQLite et leurs fichiers annexes : base.sqlite, base.sqlite3, base.db-wal, base.s3db… */
const DATABASE_FILE_PATTERN = /\.(?:sqlite3?|db3?|s3db|sl3)(?:-[a-z]+)?$/i;

/** Les 16 premiers octets de tout fichier SQLite 3, quelle que soit son extension. */
const SQLITE_HEADER = Buffer.from('SQLite format 3\0', 'latin1');

/** Comme Git : un octet nul dans les 8 000 premiers octets signale un fichier binaire. */
const BINARY_DETECTION_LENGTH = 8000;

/** Seuls fichiers admis sous content/ : les fiches de sources, et les README. */
const ALLOWED_CONTENT_FILE_PATTERN = /^content\/(?:sources\/[^/]+\.json|(?:.+\/)?README\.md)$/;

const FORBIDDEN_DIRECTORIES = [PRIVATE_CONTENT_DIRECTORY, BUILD_CONTENT_DIRECTORY, CACHE_DIRECTORY];

/** Résultat des contrôles : problèmes à corriger, et chiffres pour le résumé. */
export type RightsVerificationReport = {
  problems: string[];
  sourceCount: number;
  declaredAssetCount: number;
  checkedFileCount: number;
  /** Nombre de textes de la base publique, ou `null` si elle n'est pas construite. */
  publicTextCount: number | null;
  /** Nombre de paquets npm contrôlés, ou `null` sans package-lock.json. */
  dependencyCount: number | null;
};

/** Fichiers suivis, ou ajoutables car non ignorés, relatifs à la racine, séparés par « / ». */
function listVersionableFiles(repositoryRoot: string): string[] {
  const output = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
    cwd: repositoryRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
  return [...new Set(output.split('\0').filter((path) => path !== ''))].sort();
}

function readDeclaredAssets(sourcesDirectory: string): {
  assets: Map<string, DeclaredAsset>;
  problems: string[];
} {
  const manifestPath = join(sourcesDirectory, ASSET_MANIFEST_FILE_NAME);
  if (!existsSync(manifestPath)) {
    return { assets: new Map(), problems: [`${MANIFEST_LABEL} : manifeste des actifs introuvable.`] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { assets: new Map(), problems: [`${MANIFEST_LABEL} : JSON illisible (${reason}).`] };
  }
  const result = validateAssetManifest(parsed);
  if (!result.success) {
    return {
      assets: new Map(),
      problems: result.problems.map((problem) => `${MANIFEST_LABEL} : ${problem}`),
    };
  }
  return { assets: new Map(result.data.actifs.map((asset) => [asset.chemin, asset])), problems: [] };
}

type FileHead = { isSqliteDatabase: boolean; isBinary: boolean };

/** Lit le début d'un fichier. `null` s'il n'est pas lisible (supprimé du disque, dossier). */
function readFileHead(path: string): FileHead | null {
  if (!existsSync(path) || !statSync(path).isFile()) return null;
  const head = Buffer.alloc(BINARY_DETECTION_LENGTH);
  const descriptor = openSync(path, 'r');
  try {
    const length = readSync(descriptor, head, 0, BINARY_DETECTION_LENGTH, 0);
    const bytes = head.subarray(0, length);
    return {
      isSqliteDatabase: bytes.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER),
      isBinary: bytes.includes(0),
    };
  } finally {
    closeSync(descriptor);
  }
}

function hasMediaExtension(path: string): boolean {
  const extensions: readonly string[] = DECLARED_MEDIA_EXTENSIONS;
  return extensions.includes(extname(path).toLowerCase());
}

/** Le problème le plus grave d'un fichier versionnable, ou `null`. Un seul message par fichier. */
function describeVersionableFileProblem(
  repositoryRoot: string,
  file: string,
  declaredAssets: Map<string, DeclaredAsset>,
): string | null {
  const forbiddenDirectory = FORBIDDEN_DIRECTORIES.find((directory) => file.startsWith(directory));
  if (forbiddenDirectory)
    return `${file} : ${forbiddenDirectory} doit rester hors de Git (vérifie .gitignore).`;
  const head = readFileHead(join(repositoryRoot, file));
  if (DATABASE_FILE_PATTERN.test(file) || head?.isSqliteDatabase) {
    return `${file} : base de données suivie ou ajoutable par Git. Les bases restent hors du dépôt.`;
  }
  if (file.startsWith('content/') && !ALLOWED_CONTENT_FILE_PATTERN.test(file)) {
    return `${file} : fichier de contenu sans fiche. Sous content/, seules les fiches content/sources/*.json sont admises pour l'instant.`;
  }
  if ((hasMediaExtension(file) || head?.isBinary) && !declaredAssets.has(file)) {
    return `${file} : média ou fichier binaire absent de ${MANIFEST_LABEL} (chemin, origine, licence, statut, preuve, sha256).`;
  }
  return null;
}

function checkVersionableFiles(
  repositoryRoot: string,
  files: string[],
  declaredAssets: Map<string, DeclaredAsset>,
): string[] {
  return files
    .map((file) => describeVersionableFileProblem(repositoryRoot, file, declaredAssets))
    .filter((problem) => problem !== null);
}

function computeFileSha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/** Chaque actif déclaré existe, a un statut publiable, et son empreinte correspond. */
function checkDeclaredAssets(repositoryRoot: string, declaredAssets: Map<string, DeclaredAsset>): string[] {
  const problems: string[] = [];
  for (const asset of declaredAssets.values()) {
    const fullPath = join(repositoryRoot, asset.chemin);
    if (!existsSync(fullPath)) {
      problems.push(`${MANIFEST_LABEL} : actif déclaré mais introuvable : ${asset.chemin}.`);
      continue;
    }
    if (!isPublishableRightsStatus(asset.statut)) {
      problems.push(
        `${MANIFEST_LABEL} : ${asset.chemin} au statut « ${asset.statut} » : non publiable, donc hors du dépôt.`,
      );
    }
    const actualSha256 = computeFileSha256(fullPath);
    if (actualSha256 !== asset.sha256) {
      problems.push(
        `${MANIFEST_LABEL} : ${asset.chemin} a changé (SHA-256 ${actualSha256}, déclaré ${asset.sha256}). Revoir sa fiche.`,
      );
    }
  }
  return problems;
}

type TextGroupRow = { sourceId: string; language: string; storedStatus: string | null; textCount: number };

function readTextGroups(database: DatabaseSync): TextGroupRow[] {
  const rows = database
    .prepare(
      `SELECT t.source_id AS sourceId, t.langue AS language, s.statut AS storedStatus, count(*) AS textCount
       FROM textes t LEFT JOIN sources s ON s.id = t.source_id
       GROUP BY t.source_id, t.langue, s.statut`,
    )
    .all();
  return rows.map((row) => ({
    sourceId: String(row.sourceId),
    language: String(row.language),
    storedStatus: typeof row.storedStatus === 'string' ? row.storedStatus : null,
    textCount: Number(row.textCount),
  }));
}

function describeTextGroupProblems(group: TextGroupRow, sourcesById: Map<string, TextSource>): string[] {
  const problems: string[] = [];
  const texts = `${group.textCount} texte(s) de la source « ${group.sourceId} »`;
  const sheet = sourcesById.get(group.sourceId);
  if (!sheet) problems.push(`${PUBLIC_DATABASE_LABEL} : ${texts}, sans fiche valide dans content/sources.`);
  else if (!isPublishableRightsStatus(sheet.statut)) {
    problems.push(`${PUBLIC_DATABASE_LABEL} : ${texts}, au statut « ${sheet.statut} » : non publiable.`);
  }
  if (group.storedStatus === null || !isPublishableRightsStatus(group.storedStatus)) {
    const stored = group.storedStatus ?? 'absent';
    problems.push(`${PUBLIC_DATABASE_LABEL} : ${texts}, statut enregistré dans la base : « ${stored} ».`);
  }
  const languages: readonly string[] = PUBLIC_DATABASE_LANGUAGES;
  if (!languages.includes(group.language)) {
    problems.push(
      `${PUBLIC_DATABASE_LABEL} : ${texts} en langue « ${group.language} ». Langues admises : ${languages.join(', ')}.`,
    );
  }
  return problems;
}

function checkStoredSources(database: DatabaseSync): string[] {
  return database
    .prepare('SELECT id, statut FROM sources ORDER BY id')
    .all()
    .filter((row) => !isPublishableRightsStatus(String(row.statut)))
    .map(
      (row) => `${PUBLIC_DATABASE_LABEL} : source « ${String(row.id)} » au statut « ${String(row.statut)} ».`,
    );
}

function checkPublicDatabase(
  databasePath: string,
  sources: TextSource[],
): { problems: string[]; textCount: number } {
  const sourcesById = new Map(sources.map((source) => [source.id, source]));
  let database: DatabaseSync | undefined;
  try {
    database = new DatabaseSync(databasePath, { readOnly: true });
    const groups = readTextGroups(database);
    return {
      problems: [
        ...groups.flatMap((group) => describeTextGroupProblems(group, sourcesById)),
        ...checkStoredSources(database),
      ],
      textCount: groups.reduce((total, group) => total + group.textCount, 0),
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { problems: [`${PUBLIC_DATABASE_LABEL} : base illisible (${reason}).`], textCount: 0 };
  } finally {
    database?.close();
  }
}

/**
 * Lance tous les contrôles de droits sur un dépôt.
 * @param repositoryRoot Racine du dépôt Git à contrôler.
 * @returns Les problèmes trouvés (vide si tout va bien) et des chiffres pour le résumé.
 * @throws Error si Git ne peut pas lister les fichiers (dossier hors d'un dépôt, Git absent).
 */
export function verifyRights(repositoryRoot: string): RightsVerificationReport {
  const paths = resolveContentPaths(repositoryRoot);
  const sourceReading = readTextSourceFiles(paths.sourcesDirectory);
  const manifest = readDeclaredAssets(paths.sourcesDirectory);
  const files = listVersionableFiles(repositoryRoot);
  const publicDatabase = existsSync(paths.publicDatabase)
    ? checkPublicDatabase(paths.publicDatabase, sourceReading.sources)
    : null;
  const dependencies = checkDependencyLicenses(paths.npmLockfile);
  return {
    problems: [
      ...sourceReading.problems,
      ...manifest.problems,
      ...checkVersionableFiles(repositoryRoot, files, manifest.assets),
      ...checkDeclaredAssets(repositoryRoot, manifest.assets),
      ...(publicDatabase?.problems ?? []),
      ...dependencies.problems,
    ],
    sourceCount: sourceReading.sources.length,
    declaredAssetCount: manifest.assets.size,
    checkedFileCount: files.length,
    publicTextCount: publicDatabase?.textCount ?? null,
    dependencyCount: dependencies.checkedPackageCount,
  };
}
