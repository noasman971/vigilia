/**
 * Contrôles de droits lancés par « npm run verifier-droits » (src/verify-rights.ts).
 *
 * 1. Chaque fiche de content/sources est valide et complète.
 * 2. Aucun fichier suivi ou ajoutable par Git n'est une base (nom ou en-tête SQLite),
 *    ni sous content/private/, content/build/ ou .cache/.
 * 3. Sous content/, seules les fiches content/sources/*.json (et les README.md) sont admises.
 * 4. Chaque média suivi ou ajoutable (extension connue, ou fichier binaire) est déclaré dans
 *    content/sources/assets.json, avec un statut publiable et la bonne empreinte SHA-256.
 * 5. Si content/build/public.sqlite existe : schéma courant (CONTENT_DATABASE_SCHEMA_VERSION) ; objets
 *    de sqlite_master (tables, index, vues, déclencheurs) identiques à ceux d'une base vide créée par
 *    CONTENT_DATABASE_SCHEMA_SQL ; aucune page libre, aucun octet après la dernière page ; metadata
 *    complète et cohérente avec la base ; seulement des textes latins de sources publiables ;
 *    remplacements du temporal (`temporal_substitutions`) de sources publiables ; fiches identiques
 *    à celles du dépôt ; empreinte du
 *    contenu intacte ; aucune ligne visée par une règle d'exclusion ; contrôle de langue sans texte
 *    ni titre du calendrier déclenché, sauf exception notée dans language-check-exceptions.json
 *    (ADR 0007, section 4.4).
 * 6. Si content/build/bibliotheque.sqlite existe : genre public ; chaque Bible et chaque document a une
 *    fiche au statut publiable, le même que dans la base ; chaque verset est d'une de ces Bibles
 *    (library/library-rights.ts).
 * 7. Si package-lock.json existe : aucune dépendance sous GPL, AGPL ou LGPL sans autre option.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  ASSET_MANIFEST_FILE_NAME,
  CONTENT_DATABASE_SCHEMA_SQL,
  CONTENT_DATABASE_SCHEMA_VERSION,
  CONTENT_METADATA_NAMES,
  DECLARED_MEDIA_EXTENSIONS,
  PUBLIC_DATABASE_LANGUAGES,
  isPublishableRightsStatus,
  validateAssetManifest,
  type ContentDatabaseKind,
  type ContentMetadataName,
  type DeclaredAsset,
  type TextDomain,
  type TextSource,
} from '@vigilia/content-schema';
import { matchExclusionRule, type ExclusionKind } from './content-exclusions.ts';
import { computeContentFingerprint } from './content-fingerprint.ts';
import { checkDependencyLicenses } from './dependency-licenses.ts';
import { readDivinumOfficiumConfig, type ContentExclusions } from './divinum-officium.ts';
import { describeError } from './errors.ts';
import { checkPublicLibrary, type LibraryRightsReport } from './library/library-rights.ts';
import {
  checkTextLanguage,
  countSuspectedLanguageMarkers,
  describeSuspectedLanguage,
} from './language-check.ts';
import {
  describeCalendarEntryKey,
  describeTextKey,
  readLanguageCheckExceptions,
  type CalendarTitleException,
  type LanguageCheckException,
} from './language-check-exceptions.ts';
import {
  BUILD_CONTENT_DIRECTORY,
  CACHE_DIRECTORY,
  PRIVATE_CONTENT_DIRECTORY,
  resolveContentPaths,
  type ContentPaths,
} from './paths.ts';
import { readTextSourceFiles } from './text-sources.ts';

const MANIFEST_LABEL = `content/sources/${ASSET_MANIFEST_FILE_NAME}`;
const PUBLIC_DATABASE_LABEL = 'content/build/public.sqlite';
const CONFIG_LABEL = 'packages/content-builder/divinum-officium.json';
const EXCEPTIONS_LABEL = 'packages/content-builder/language-check-exceptions.json';
const REBUILD_REMEDY = 'Reconstruis-la : npm run contenu:construire.';

/** Langue contrôlée par le contrôle de langue : le latin. */
const LANGUAGE_CHECKED = 'la';

/** Genre attendu dans `metadata.database_kind` de content/build/public.sqlite. */
const PUBLIC_DATABASE_KIND: ContentDatabaseKind = 'public';

/** Noms français des types d'objets de sqlite_master, pour les messages. */
const SCHEMA_OBJECT_TYPE_LABELS: Record<string, string> = {
  table: 'table',
  index: 'index',
  view: 'vue',
  trigger: 'déclencheur',
};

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
  /** Textes latins passés au contrôle de langue, ou `null` sans base publique lisible. */
  languageCheckedTextCount: number | null;
  /** Titres du calendrier passés au contrôle de langue, ou `null` sans base publique. */
  languageCheckedTitleCount: number | null;
  /** Remplacements du temporal contrôlés, ou `null` sans base publique lisible. */
  temporalSubstitutionCount: number | null;
  /** Bibliothèque publique, ou `null` si elle n'est pas construite. */
  publicLibrary: LibraryRightsReport | null;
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
    const reason = describeError(error);
    return { assets: new Map(), problems: [`${MANIFEST_LABEL} : JSON illisible (${reason}).`] };
  }
  const result = validateAssetManifest(parsed);
  if (!result.success) {
    return {
      assets: new Map(),
      problems: result.problems.map((problem) => `${MANIFEST_LABEL} : ${problem}`),
    };
  }
  return { assets: new Map(result.data.assets.map((asset) => [asset.path, asset])), problems: [] };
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
    return `${file} : média ou fichier binaire absent de ${MANIFEST_LABEL} (path, origin, license, rightsStatus, proof, sha256).`;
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
    const fullPath = join(repositoryRoot, asset.path);
    if (!existsSync(fullPath)) {
      problems.push(`${MANIFEST_LABEL} : actif déclaré mais introuvable : ${asset.path}.`);
      continue;
    }
    if (!isPublishableRightsStatus(asset.rightsStatus)) {
      problems.push(
        `${MANIFEST_LABEL} : ${asset.path} au statut « ${asset.rightsStatus} » : non publiable, donc hors du dépôt.`,
      );
    }
    const actualSha256 = computeFileSha256(fullPath);
    if (actualSha256 !== asset.sha256) {
      problems.push(
        `${MANIFEST_LABEL} : ${asset.path} a changé (SHA-256 ${actualSha256}, déclaré ${asset.sha256}). Revoir sa fiche.`,
      );
    }
  }
  return problems;
}

/**
 * Règles du dépôt qui s'appliquent à la base publique : tri du contenu, commit épinglé de
 * Divinum Officium, exceptions de langue.
 */
type PublicDatabaseRules = {
  exclusions: ContentExclusions | null;
  /** `commit` de divinum-officium.json, ou `null` si le fichier est absent ou invalide. */
  divinumOfficiumCommit: string | null;
  exceptions: LanguageCheckException[];
  calendarTitleExceptions: CalendarTitleException[];
  problems: string[];
};

function readPublicDatabaseRules(paths: ContentPaths): PublicDatabaseRules {
  const problems: string[] = [];
  let exclusions: ContentExclusions | null = null;
  let divinumOfficiumCommit: string | null = null;
  if (!existsSync(paths.divinumOfficiumConfig)) {
    problems.push(
      `${CONFIG_LABEL} : fichier introuvable : les exclusions et le commit de la base publique ne sont pas contrôlés.`,
    );
  } else {
    try {
      const config = readDivinumOfficiumConfig(paths.divinumOfficiumConfig);
      exclusions = config.exclusions;
      divinumOfficiumCommit = config.commit;
    } catch (error) {
      const reason = describeError(error);
      problems.push(`${CONFIG_LABEL} : ${reason}`);
    }
  }
  const exceptionReading = readLanguageCheckExceptions(paths.languageCheckExceptions, EXCEPTIONS_LABEL);
  problems.push(...exceptionReading.problems);
  return {
    exclusions,
    divinumOfficiumCommit,
    exceptions: exceptionReading.exceptions,
    calendarTitleExceptions: exceptionReading.calendarTitleExceptions,
    problems,
  };
}

type TextGroupRow = { sourceId: string; language: string; storedStatus: string | null; textCount: number };

function readTextGroups(database: DatabaseSync): TextGroupRow[] {
  const rows = database
    .prepare(
      `SELECT t.source_id AS sourceId, t.language AS language, s.rights_status AS storedStatus,
         count(*) AS textCount
       FROM texts t LEFT JOIN sources s ON s.id = t.source_id
       GROUP BY t.source_id, t.language, s.rights_status`,
    )
    .all();
  return rows.map((row) => ({
    sourceId: String(row.sourceId),
    language: String(row.language),
    storedStatus: typeof row.storedStatus === 'string' ? row.storedStatus : null,
    textCount: Number(row.textCount),
  }));
}

/**
 * Lignes d'une source dans la base publique : fiche valide et publiable dans le dépôt, statut
 * enregistré publiable dans la base.
 * @param rows Lignes visées, pour le message (« 3 texte(s) de la source « do-latin » »).
 */
function describeSourceRightsProblems(
  rows: string,
  sourceId: string,
  storedStatus: string | null,
  sourcesById: Map<string, TextSource>,
): string[] {
  const problems: string[] = [];
  const sheet = sourcesById.get(sourceId);
  if (!sheet) problems.push(`${PUBLIC_DATABASE_LABEL} : ${rows}, sans fiche valide dans content/sources.`);
  else if (!isPublishableRightsStatus(sheet.rightsStatus)) {
    problems.push(`${PUBLIC_DATABASE_LABEL} : ${rows}, au statut « ${sheet.rightsStatus} » : non publiable.`);
  }
  if (storedStatus === null || !isPublishableRightsStatus(storedStatus)) {
    const stored = storedStatus ?? 'absent';
    problems.push(`${PUBLIC_DATABASE_LABEL} : ${rows}, statut enregistré dans la base : « ${stored} ».`);
  }
  return problems;
}

function describeTextGroupProblems(group: TextGroupRow, sourcesById: Map<string, TextSource>): string[] {
  const texts = `${group.textCount} texte(s) de la source « ${group.sourceId} »`;
  const problems = describeSourceRightsProblems(texts, group.sourceId, group.storedStatus, sourcesById);
  const languages: readonly string[] = PUBLIC_DATABASE_LANGUAGES;
  if (!languages.includes(group.language)) {
    problems.push(
      `${PUBLIC_DATABASE_LABEL} : ${texts} en langue « ${group.language} ». Langues admises : ${languages.join(', ')}.`,
    );
  }
  return problems;
}

/**
 * Remplacements du temporal (schéma 2, ADR 0008, section 4.4) : chacun d'une source publiable, comme
 * les textes. La table existe : le contrôle des objets du schéma passe avant.
 * @returns Les problèmes, et le nombre de remplacements contrôlés.
 */
function checkTemporalSubstitutionSources(
  database: DatabaseSync,
  sourcesById: Map<string, TextSource>,
): { problems: string[]; count: number } {
  const groups = database
    .prepare(
      `SELECT t.source_id AS sourceId, s.rights_status AS storedStatus, count(*) AS n
       FROM temporal_substitutions t LEFT JOIN sources s ON s.id = t.source_id
       GROUP BY t.source_id, s.rights_status`,
    )
    .all();
  const problems = groups.flatMap((group) => {
    const rows = `${Number(group.n)} remplacement(s) du temporal de la source « ${String(group.sourceId)} »`;
    const storedStatus = typeof group.storedStatus === 'string' ? group.storedStatus : null;
    return describeSourceRightsProblems(rows, String(group.sourceId), storedStatus, sourcesById);
  });
  return { problems, count: groups.reduce((total, group) => total + Number(group.n), 0) };
}

function checkStoredSourceStatuses(database: DatabaseSync): string[] {
  return database
    .prepare('SELECT id, rights_status FROM sources ORDER BY id')
    .all()
    .filter((row) => !isPublishableRightsStatus(String(row.rights_status)))
    .map(
      (row) =>
        `${PUBLIC_DATABASE_LABEL} : source « ${String(row.id)} » au statut « ${String(row.rights_status)} ».`,
    );
}

/** Colonnes de `sources`, et la valeur que la fiche du dépôt y met. */
const SOURCE_COLUMNS: { column: string; readSheetValue: (source: TextSource) => string | null }[] = [
  { column: 'name', readSheetValue: (source) => source.name },
  { column: 'authors', readSheetValue: (source) => JSON.stringify(source.authors) },
  { column: 'edition', readSheetValue: (source) => source.edition },
  { column: 'url', readSheetValue: (source) => source.url },
  { column: 'license', readSheetValue: (source) => source.license },
  { column: 'rights_status', readSheetValue: (source) => source.rightsStatus },
  { column: 'proof', readSheetValue: (source) => source.proof },
  { column: 'digital_file', readSheetValue: (source) => source.digitalFile },
  { column: 'note', readSheetValue: (source) => source.note },
  { column: 'reviewer', readSheetValue: (source) => source.review?.reviewer ?? null },
  { column: 'reviewed_on', readSheetValue: (source) => source.review?.reviewedOn ?? null },
];

/** Une fiche recopiée dans la base doit être celle du dépôt : sinon la base est périmée. */
function checkStoredSourceSheets(database: DatabaseSync, sourcesById: Map<string, TextSource>): string[] {
  const problems: string[] = [];
  for (const row of database.prepare('SELECT * FROM sources ORDER BY id').all()) {
    const sheet = sourcesById.get(String(row.id));
    if (!sheet) continue; // Signalé par describeTextGroupProblems si la source a des textes.
    const changedColumns = SOURCE_COLUMNS.filter(
      ({ column, readSheetValue }) => (row[column] ?? null) !== readSheetValue(sheet),
    ).map(({ column }) => column);
    if (changedColumns.length > 0) {
      problems.push(
        `${PUBLIC_DATABASE_LABEL} : la fiche « ${String(row.id)} » de la base diffère de content/sources/${String(row.id)}.json (${changedColumns.join(', ')}). ${REBUILD_REMEDY}`,
      );
    }
  }
  return problems;
}

function readMetadataValue(database: DatabaseSync, name: string): string | null {
  const row = database.prepare('SELECT value FROM metadata WHERE name = ?').get(name);
  return typeof row?.value === 'string' ? row.value : null;
}

/** L'empreinte enregistrée à la construction doit être celle du contenu actuel. */
function checkContentFingerprint(database: DatabaseSync): string[] {
  const storedFingerprint = readMetadataValue(database, 'content_fingerprint');
  const computedFingerprint = computeContentFingerprint(database);
  if (storedFingerprint === computedFingerprint) return [];
  return [
    `${PUBLIC_DATABASE_LABEL} : empreinte du contenu ${computedFingerprint}, enregistrée ${storedFingerprint ?? 'absente'} : base modifiée après sa construction. ${REBUILD_REMEDY}`,
  ];
}

/**
 * Valeur numérique d'un PRAGMA en lecture (« user_version », « page_count »…).
 * @param database Base ouverte.
 * @param name Nom du PRAGMA, sans argument.
 */
function readPragmaNumber(database: DatabaseSync, name: string): number {
  return Number(database.prepare(`PRAGMA ${name}`).get()?.[name]);
}

function readUserVersion(database: DatabaseSync): number {
  return readPragmaNumber(database, 'user_version');
}

/**
 * Valeurs de `metadata` qu'on peut recalculer (ADR 0007, section 2.2) : depuis la base elle-même,
 * et depuis divinum-officium.json pour le commit. `content_fingerprint` a son propre contrôle ;
 * `built_at`, `vigilia_commit` et `divinum_officium_repository` ne sont pas contrôlés.
 */
function computeExpectedMetadata(
  database: DatabaseSync,
  divinumOfficiumCommit: string | null,
): Partial<Record<ContentMetadataName, string>> {
  // Même requête et même ordre que la construction (writeMetadata).
  const languages = database
    .prepare('SELECT DISTINCT language FROM texts ORDER BY language')
    .all()
    .map((row) => String(row.language));
  const textCount = Number(database.prepare('SELECT count(*) AS n FROM texts').get()?.n);
  return {
    schema_version: String(readUserVersion(database)),
    database_kind: PUBLIC_DATABASE_KIND,
    languages: JSON.stringify(languages),
    text_count: String(textCount),
    ...(divinumOfficiumCommit === null ? {} : { divinum_officium_commit: divinumOfficiumCommit }),
  };
}

/** Noms de `metadata` : exactement ceux de CONTENT_METADATA_NAMES, ni plus ni moins. */
function checkMetadataNames(storedNames: string[]): string[] {
  const expectedNames: readonly string[] = CONTENT_METADATA_NAMES;
  const missing = expectedNames.filter((name) => !storedNames.includes(name));
  const unknown = storedNames.filter((name) => !expectedNames.includes(name));
  return [
    ...missing.map((name) => `${PUBLIC_DATABASE_LABEL} : metadata « ${name} » absente. ${REBUILD_REMEDY}`),
    ...unknown.map(
      (name) =>
        `${PUBLIC_DATABASE_LABEL} : metadata « ${name} » inconnue (noms admis : CONTENT_METADATA_NAMES). ${REBUILD_REMEDY}`,
    ),
  ];
}

/**
 * Table `metadata` : noms attendus, et valeurs cohérentes avec la base et avec le dépôt. Elle
 * n'entre pas dans l'empreinte du contenu : sans ce contrôle, une valeur fausse passerait.
 */
function checkMetadata(database: DatabaseSync, divinumOfficiumCommit: string | null): string[] {
  const stored = new Map(
    database
      .prepare('SELECT name, value FROM metadata ORDER BY name')
      .all()
      .map((row) => [String(row.name), String(row.value)]),
  );
  const expected = computeExpectedMetadata(database, divinumOfficiumCommit);
  const wrongValues = Object.entries(expected).flatMap(([name, value]) => {
    const storedValue = stored.get(name);
    if (storedValue === undefined || storedValue === value) return [];
    return [
      `${PUBLIC_DATABASE_LABEL} : metadata « ${name} » vaut « ${storedValue} », attendu « ${value} ». ${REBUILD_REMEDY}`,
    ];
  });
  return [...checkMetadataNames([...stored.keys()]), ...wrongValues];
}

type TextRow = {
  domain: TextDomain;
  file: string;
  section: string;
  variantCondition: string;
  language: string;
  content: string;
};

function readTexts(database: DatabaseSync): TextRow[] {
  return database
    .prepare(
      `SELECT domain, file, section, variant_condition, language, content FROM texts
       ORDER BY domain, file, section, variant_condition, language`,
    )
    .all()
    .map((row) => ({
      domain: String(row.domain) as TextDomain,
      file: String(row.file),
      section: String(row.section),
      variantCondition: String(row.variant_condition),
      language: String(row.language),
      content: String(row.content),
    }));
}

/** Aucune ligne de la base publique ne doit être visée par une règle d'exclusion. */
function checkExcludedTexts(texts: TextRow[], exclusions: ContentExclusions): string[] {
  const countsByElement = new Map<string, { kind: ExclusionKind; element: string; count: number }>();
  for (const text of texts) {
    const match = matchExclusionRule(exclusions, text);
    if (!match) continue;
    const key = `${match.kind}\u0000${match.element}`;
    const entry = countsByElement.get(key) ?? { kind: match.kind, element: match.element, count: 0 };
    entry.count++;
    countsByElement.set(key, entry);
  }
  return [...countsByElement.values()].map(
    (entry) =>
      `${PUBLIC_DATABASE_LABEL} : ${entry.count} ligne(s) visée(s) par l'exclusion « ${entry.element} » (${entry.kind}) de divinum-officium.json : base construite avant un changement de la liste ? ${REBUILD_REMEDY}`,
  );
}

function describeTextLocation(text: TextRow): string {
  const variant = text.variantCondition ? ` variante « ${text.variantCondition} »` : '';
  return `${text.domain}/${text.file} [${text.section}]${variant} (${text.language})`;
}

/**
 * Contrôle de langue des textes latins, avec les exceptions du dépôt.
 * Une exception qui ne vise aucun texte de la base est aussi un problème.
 */
function checkTextLanguages(
  texts: TextRow[],
  exceptions: LanguageCheckException[],
): { problems: string[]; checkedTextCount: number } {
  const exceptionKeys = new Set(exceptions.map(describeTextKey));
  const textKeys = new Set(texts.map(describeTextKey));
  const problems: string[] = [];
  let checkedTextCount = 0;
  for (const text of texts) {
    if (text.language !== LANGUAGE_CHECKED) continue;
    checkedTextCount++;
    const result = checkTextLanguage(text.content);
    if (!result.suspectedLanguage || exceptionKeys.has(describeTextKey(text))) continue;
    const markerCount = countSuspectedLanguageMarkers(result, result.suspectedLanguage);
    problems.push(
      `${PUBLIC_DATABASE_LABEL} : ${describeTextLocation(text)} ressemble à ${describeSuspectedLanguage(result.suspectedLanguage)} (${markerCount} mots repères sur ${result.wordCount}). Exclure la section dans divinum-officium.json, ou, si c'est du latin, l'ajouter à language-check-exceptions.json avec la raison.`,
    );
  }
  for (const exception of exceptions) {
    if (textKeys.has(describeTextKey(exception))) continue;
    problems.push(
      `${EXCEPTIONS_LABEL} : l'exception ${describeTextLocation({ ...exception, content: '' })} ne vise aucun texte de ${PUBLIC_DATABASE_LABEL}. La retirer.`,
    );
  }
  return { problems, checkedTextCount };
}

type CalendarTitleRow = { monthDay: string; position: number; file: string; title: string };

function readCalendarTitles(database: DatabaseSync): CalendarTitleRow[] {
  return database
    .prepare('SELECT month_day, position, file, title FROM calendar_entries ORDER BY month_day, position')
    .all()
    .map((row) => ({
      monthDay: String(row.month_day),
      position: Number(row.position),
      file: String(row.file),
      title: String(row.title),
    }));
}

function describeCalendarLocation(entry: { monthDay: string; position: number; file: string }): string {
  return `calendrier ${entry.monthDay}, position ${entry.position} (${entry.file})`;
}

/**
 * Contrôle de langue des titres du calendrier, avec les exceptions du dépôt. Le titre n'est jamais
 * changé : un titre déclenché se décide par une exception notée, avec sa raison.
 */
function checkCalendarTitleLanguages(
  entries: CalendarTitleRow[],
  exceptions: CalendarTitleException[],
): string[] {
  const exceptionKeys = new Set(exceptions.map(describeCalendarEntryKey));
  const entryKeys = new Set(entries.map(describeCalendarEntryKey));
  const problems: string[] = [];
  for (const entry of entries) {
    const result = checkTextLanguage(entry.title);
    if (!result.suspectedLanguage || exceptionKeys.has(describeCalendarEntryKey(entry))) continue;
    const markerCount = countSuspectedLanguageMarkers(result, result.suspectedLanguage);
    problems.push(
      `${PUBLIC_DATABASE_LABEL} : le titre du ${describeCalendarLocation(entry)} ressemble à ${describeSuspectedLanguage(result.suspectedLanguage)} (${markerCount} mots repères sur ${result.wordCount}). Le noter, avec la raison, dans « calendarTitles » de language-check-exceptions.json, ou demander au propriétaire.`,
    );
  }
  for (const exception of exceptions) {
    if (entryKeys.has(describeCalendarEntryKey(exception))) continue;
    problems.push(
      `${EXCEPTIONS_LABEL} : l'exception du ${describeCalendarLocation(exception)} ne vise aucune ligne de ${PUBLIC_DATABASE_LABEL}. La retirer.`,
    );
  }
  return problems;
}

/** Un objet de sqlite_master : table, index, vue ou déclencheur. */
type SchemaObject = { type: string; name: string; tableName: string; sql: string | null };

/** Espaces ramenés à un seul : seule une différence de sens compte. `null` pour un index implicite. */
function normalizeSchemaSql(sql: unknown): string | null {
  return typeof sql === 'string' ? sql.replace(/\s+/g, ' ').trim() : null;
}

/** Objets d'une base, rangés par « type, nom ». */
function readSchemaObjects(database: DatabaseSync): Map<string, SchemaObject> {
  const objects = new Map<string, SchemaObject>();
  for (const row of database.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master').all()) {
    const object: SchemaObject = {
      type: String(row.type),
      name: String(row.name),
      tableName: String(row.tbl_name),
      sql: normalizeSchemaSql(row.sql),
    };
    objects.set(`${object.type}\u0000${object.name}`, object);
  }
  return objects;
}

/** Objets d'une base vide au schéma attendu, créée en mémoire par CONTENT_DATABASE_SCHEMA_SQL. */
function readExpectedSchemaObjects(): Map<string, SchemaObject> {
  const reference = new DatabaseSync(':memory:');
  try {
    reference.exec(CONTENT_DATABASE_SCHEMA_SQL);
    return readSchemaObjects(reference);
  } finally {
    reference.close();
  }
}

function describeSchemaObject(object: SchemaObject): string {
  return `${SCHEMA_OBJECT_TYPE_LABELS[object.type] ?? object.type} « ${object.name} »`;
}

/** Le problème d'un objet présent dans l'une des deux bases au moins, ou `null`. */
function describeSchemaObjectProblem(
  actual: SchemaObject | undefined,
  expected: SchemaObject | undefined,
): string | null {
  const schema = `schéma version ${CONTENT_DATABASE_SCHEMA_VERSION}`;
  if (actual === undefined && expected !== undefined) {
    return `${PUBLIC_DATABASE_LABEL} : objet du ${schema} absent : ${describeSchemaObject(expected)}. ${REBUILD_REMEDY}`;
  }
  if (actual !== undefined && expected === undefined) {
    return `${PUBLIC_DATABASE_LABEL} : objet hors du ${schema} : ${describeSchemaObject(actual)}. ${REBUILD_REMEDY}`;
  }
  if (actual === undefined || expected === undefined) return null;
  if (actual.tableName === expected.tableName && actual.sql === expected.sql) return null;
  return `${PUBLIC_DATABASE_LABEL} : objet différent du ${schema} : ${describeSchemaObject(actual)}. ${REBUILD_REMEDY}`;
}

/**
 * Objets de la base face à ceux du schéma attendu. Une table ajoutée, une vue remplacée ou un
 * déclencheur n'entrent pas dans l'empreinte du contenu, mais ils partiraient avec la base.
 */
function checkSchemaObjects(database: DatabaseSync): string[] {
  const actual = readSchemaObjects(database);
  const expected = readExpectedSchemaObjects();
  const keys = [...new Set([...actual.keys(), ...expected.keys()])].sort();
  return keys
    .map((key) => describeSchemaObjectProblem(actual.get(key), expected.get(key)))
    .filter((problem) => problem !== null);
}

/**
 * Octets hors du contenu logique, qui partiraient avec le fichier sans qu'aucun objet ne les montre :
 * pages libres (données supprimées sans VACUUM, par exemple une table française créée puis supprimée)
 * et octets après la dernière page. La construction finit par VACUUM : il ne doit y en avoir aucun.
 * @param database Base ouverte, aux objets du schéma attendu.
 * @param databasePath Chemin du fichier de la base.
 */
function checkStorageLayout(database: DatabaseSync, databasePath: string): string[] {
  const problems: string[] = [];
  const freePageCount = readPragmaNumber(database, 'freelist_count');
  if (freePageCount !== 0) {
    problems.push(
      `${PUBLIC_DATABASE_LABEL} : ${freePageCount} page(s) libre(s), où des données supprimées peuvent rester. ${REBUILD_REMEDY}`,
    );
  }
  const expectedSize = readPragmaNumber(database, 'page_count') * readPragmaNumber(database, 'page_size');
  const fileSize = statSync(databasePath).size;
  if (fileSize !== expectedSize) {
    problems.push(
      `${PUBLIC_DATABASE_LABEL} : fichier de ${fileSize} octets pour ${expectedSize} octets de pages : octets hors de la base. ${REBUILD_REMEDY}`,
    );
  }
  return problems;
}

/**
 * Schéma de la base : version courante attendue (une base d'une phase précédente doit être
 * reconstruite), puis les mêmes objets qu'une base vide au schéma courant, puis aucun octet hors du
 * contenu logique. Au moindre écart, les autres contrôles n'ont pas lieu.
 * @param database Base ouverte.
 * @param databasePath Chemin du fichier de la base.
 */
function listSchemaProblems(database: DatabaseSync, databasePath: string): string[] {
  const version = readUserVersion(database);
  if (version !== CONTENT_DATABASE_SCHEMA_VERSION) {
    return [
      `${PUBLIC_DATABASE_LABEL} : schéma version ${version}, attendu ${CONTENT_DATABASE_SCHEMA_VERSION} (base d'une phase précédente ?). ${REBUILD_REMEDY}`,
    ];
  }
  const objectProblems = checkSchemaObjects(database);
  return objectProblems.length > 0 ? objectProblems : checkStorageLayout(database, databasePath);
}

type PublicDatabaseCheck = {
  problems: string[];
  textCount: number;
  languageCheckedTextCount: number | null;
  languageCheckedTitleCount: number | null;
  temporalSubstitutionCount: number | null;
};

/** Contrôle arrêté avant de lire les textes : les problèmes seulement, aucun chiffre. */
function stopPublicDatabaseCheck(problems: string[]): PublicDatabaseCheck {
  return {
    problems,
    textCount: 0,
    languageCheckedTextCount: null,
    languageCheckedTitleCount: null,
    temporalSubstitutionCount: null,
  };
}

/** Contrôles d'une base publique ouverte, au bon schéma et aux bons objets. */
function checkOpenPublicDatabase(
  database: DatabaseSync,
  sourcesById: Map<string, TextSource>,
  rules: PublicDatabaseRules,
): PublicDatabaseCheck {
  const groups = readTextGroups(database);
  const texts = readTexts(database);
  const languageCheck = checkTextLanguages(texts, rules.exceptions);
  const calendarTitles = readCalendarTitles(database);
  const substitutions = checkTemporalSubstitutionSources(database, sourcesById);
  return {
    problems: [
      ...rules.problems,
      ...groups.flatMap((group) => describeTextGroupProblems(group, sourcesById)),
      ...substitutions.problems,
      ...checkStoredSourceStatuses(database),
      ...checkStoredSourceSheets(database, sourcesById),
      ...checkMetadata(database, rules.divinumOfficiumCommit),
      ...checkContentFingerprint(database),
      ...(rules.exclusions ? checkExcludedTexts(texts, rules.exclusions) : []),
      ...languageCheck.problems,
      ...checkCalendarTitleLanguages(calendarTitles, rules.calendarTitleExceptions),
    ],
    textCount: groups.reduce((total, group) => total + group.textCount, 0),
    languageCheckedTextCount: languageCheck.checkedTextCount,
    languageCheckedTitleCount: calendarTitles.length,
    temporalSubstitutionCount: substitutions.count,
  };
}

function checkPublicDatabase(
  databasePath: string,
  sources: TextSource[],
  rules: PublicDatabaseRules,
): PublicDatabaseCheck {
  const sourcesById = new Map(sources.map((source) => [source.id, source]));
  let database: DatabaseSync | undefined;
  try {
    database = new DatabaseSync(databasePath, { readOnly: true });
    const schemaProblems = listSchemaProblems(database, databasePath);
    if (schemaProblems.length > 0) return stopPublicDatabaseCheck([...rules.problems, ...schemaProblems]);
    return checkOpenPublicDatabase(database, sourcesById, rules);
  } catch (error) {
    return stopPublicDatabaseCheck([`${PUBLIC_DATABASE_LABEL} : base illisible (${describeError(error)}).`]);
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
    ? checkPublicDatabase(paths.publicDatabase, sourceReading.sources, readPublicDatabaseRules(paths))
    : null;
  const publicLibrary = existsSync(paths.publicLibrary)
    ? checkPublicLibrary(paths.publicLibrary, sourceReading.sources)
    : null;
  const dependencies = checkDependencyLicenses(paths.npmLockfile);
  return {
    problems: [
      ...sourceReading.problems,
      ...manifest.problems,
      ...checkVersionableFiles(repositoryRoot, files, manifest.assets),
      ...checkDeclaredAssets(repositoryRoot, manifest.assets),
      ...(publicDatabase?.problems ?? []),
      ...(publicLibrary?.problems ?? []),
      ...dependencies.problems,
    ],
    sourceCount: sourceReading.sources.length,
    declaredAssetCount: manifest.assets.size,
    checkedFileCount: files.length,
    publicTextCount: publicDatabase?.textCount ?? null,
    languageCheckedTextCount: publicDatabase?.languageCheckedTextCount ?? null,
    languageCheckedTitleCount: publicDatabase?.languageCheckedTitleCount ?? null,
    temporalSubstitutionCount: publicDatabase?.temporalSubstitutionCount ?? null,
    publicLibrary,
    dependencyCount: dependencies.checkedPackageCount,
  };
}
