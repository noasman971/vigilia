/**
 * Construction d'une base de contenu au schéma courant (ADR 0007, sections 2 à 4 ; schéma 2 : ADR 0008,
 * section 4.4).
 *
 * Logique seule, sans `process.exit` : les scripts « contenu », « contenu:construire » et les
 * tests l'appellent. Une erreur lève une `Error` en français ; la base à moitié écrite est alors
 * supprimée.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  CONTENT_DATABASE_SCHEMA_SQL,
  CONTENT_DATABASE_SCHEMA_VERSION,
  MISSING_REFERENCE_MARKER_PREFIX,
  PREAMBLE_SECTION_NAME,
  TEXT_DOMAINS,
  isPublishableRightsStatus,
  type ContentDatabaseKind,
  type ContentMetadataName,
  type TextDomain,
  type TextSource,
} from '@vigilia/content-schema';
import { ExclusionCounter, describeIneffectiveExclusions, matchExclusionRule } from './content-exclusions.ts';
import { computeContentFingerprint } from './content-fingerprint.ts';
import {
  type DivinumOfficiumConfig,
  type DivinumOfficiumCorpusConfig,
  type DivinumOfficiumScope,
  listLanguageIndependentFolders,
  readDivinumOfficiumConfig,
} from './divinum-officium.ts';
import {
  DivinumOfficiumCorpus,
  type CorpusSection,
  type ResolvedSection,
} from './divinum-officium-corpus.ts';
import { describeError } from './errors.ts';
import {
  checkTextLanguage,
  countSuspectedLanguageMarkers,
  type SuspectedLanguage,
} from './language-check.ts';
import { DEFAULT_CONTENT_PATHS, describeRepositoryPath, type ContentPaths } from './paths.ts';
import { insertTemporalSubstitutions, type TemporalSubstitutionsReport } from './temporal-substitutions.ts';
import { loadTextSources } from './text-sources.ts';

/** Éditions des Kalendaria lues, dans l'ordre : chacune ne note que ses changements. */
export const KALENDARIUM_EDITIONS = ['1570', '1888', '1906', '1939', '1954', '1955', '1960'] as const;

/** Langue contrôlée par le contrôle de langue : le latin. */
const LANGUAGE_CHECKED = 'la';

/** Nombre maximal d'exemples de renvois manquants dans le rapport. */
const MAX_MISSING_REFERENCE_EXAMPLES = 25;

/** Ce que demande une construction. */
export type ContentBuildOptions = {
  /** divinum-officium.json validé. */
  config: DivinumOfficiumConfig;
  /** Copie de Divinum Officium (.cache/divinum-officium). */
  cacheDirectory: string;
  /** Fiches validées de content/sources. */
  sources: TextSource[];
  /** `public` : sources publiables seulement ; `private` : toutes. */
  scope: DivinumOfficiumScope;
  /** Base à écrire : elle est supprimée puis recréée. */
  databasePath: string;
  /** Date de construction, UTC, à la seconde : AAAA-MM-JJTHH:MM:SSZ. */
  builtAt: string;
  /** Commit du dépôt Vigilia (`describeVigiliaCommit`). */
  vigiliaCommit: string;
  /** Racine du dépôt, pour écrire `databasePath` en relatif dans le rapport. Par défaut, ce dépôt. */
  repositoryRoot?: string;
};

/** Un texte latin que le contrôle de langue soupçonne d'être d'une autre langue. */
export type FlaggedText = {
  domain: TextDomain;
  file: string;
  section: string;
  variantCondition: string;
  language: string;
  suspectedLanguage: SuspectedLanguage;
  /** Repères de la langue soupçonnée. */
  markerCount: number;
  wordCount: number;
};

/** Un titre du calendrier que le contrôle de langue soupçonne de ne pas être latin. */
export type FlaggedCalendarTitle = {
  monthDay: string;
  position: number;
  file: string;
  suspectedLanguage: SuspectedLanguage;
  /** Repères de la langue soupçonnée. */
  markerCount: number;
  wordCount: number;
};

/** Chiffres d'un corpus. */
export type CorpusBuildReport = {
  sourceId: string;
  language: string;
  textCount: number;
  dayDependentTextCount: number;
  /** Renvois introuvables, comptés sur tous les renvois résolus (même calcul qu'en phase 0). */
  missingReferenceCount: number;
  missingReferenceExamples: string[];
  rejectedSubstitutions: string[];
  /**
   * Renvois de domaine gardés (« domaine/fichier [section] -> Fichier:Section ») : texte de l'office
   * que la messe lit, cible différente pour la messe (ADR 0008, section 4.5, point 2). Aussi les
   * sections héritées gardées en « @Parent:Section » (héritage de domaine). Notés sur toutes les
   * sections résolues, textes exclus compris, comme les renvois introuvables.
   */
  domainReferences: string[];
  textsWithMissingReferenceMarker: number;
  excludedTextCounts: { file: number; sectionName: number; section: number };
};

/** Rapport d'une construction, écrit à côté de la base et affiché. */
export type ContentBuildReport = {
  databaseKind: ContentDatabaseKind;
  /** Relatif à la racine du dépôt, avec « / ». */
  databasePath: string;
  schemaVersion: number;
  divinumOfficiumCommit: string;
  contentFingerprint: string;
  corpora: CorpusBuildReport[];
  calendarEntryCount: number;
  calendarDayCount: number;
  /** Table `temporal_substitutions` : lignes écrites, lignes de 1960 écartées (jamais lues). */
  temporalSubstitutions: TemporalSubstitutionsReport;
  /** Textes « la » seulement, et titres du calendrier. */
  languageCheck: {
    checkedTextCount: number;
    flaggedTexts: FlaggedText[];
    checkedTitleCount: number;
    flaggedTitles: FlaggedCalendarTitle[];
  };
};

type CalendarEntry = { file: string; title: string; rank: string };

/**
 * Date de construction au format de `metadata.built_at`.
 * @param date Instant de la construction.
 * @returns AAAA-MM-JJTHH:MM:SSZ, en UTC, sans millisecondes.
 */
export function formatBuiltAt(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Commit du dépôt Vigilia : `git rev-parse HEAD`, suivi de « +modified » si un fichier suivi est
 * modifié ; « unknown » si Git échoue.
 * @param repositoryRoot Racine du dépôt.
 */
export function describeVigiliaCommit(repositoryRoot: string): string {
  const runGit = (args: string[]) =>
    execFileSync('git', args, {
      cwd: repositoryRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    });
  try {
    const commit = runGit(['rev-parse', 'HEAD']).trim();
    const changes = runGit(['status', '--porcelain', '--untracked-files=no']).trim();
    return changes === '' ? commit : `${commit}+modified`;
  } catch {
    return 'unknown';
  }
}

/** Le chemin d'un fichier lu est-il retenu par `includedPaths` (frontière à « / ») ? */
function isIncludedPath(contentPath: string, includedPath: string): boolean {
  return contentPath === includedPath || contentPath.startsWith(`${includedPath}/`);
}

/** Un fichier lu. `isLanguageIndependent` : hors du dossier de langue, gardé brut. */
type CorpusFile = { domain: TextDomain; file: string; isLanguageIndependent: boolean };

/** Fichiers `.txt` d'un dossier, récursivement, sans « .txt », chemins avec « / » triés. */
function listTextFiles(folderPath: string): string[] {
  if (!existsSync(folderPath)) return [];
  return readdirSync(folderPath, { recursive: true, encoding: 'utf8' })
    .map((entry) => entry.replace(/\\/g, '/'))
    .filter((entry) => entry.endsWith('.txt'))
    .sort()
    .map((entry) => entry.replace(/\.txt$/, ''));
}

/** Fichiers `.txt` de `includedFolders`, dans l'ordre : domaines, dossiers, chemins avec « / » triés. */
function listIncludedFolderFiles(
  config: DivinumOfficiumConfig,
  webRoot: string,
  languageFolder: string,
): CorpusFile[] {
  const files: CorpusFile[] = [];
  for (const domain of TEXT_DOMAINS) {
    const languageRoot = join(webRoot, domain, languageFolder);
    for (const folder of config.includedFolders[domain]) {
      for (const file of listTextFiles(join(languageRoot, folder))) {
        files.push({ domain, file: `${folder}/${file}`, isLanguageIndependent: false });
      }
    }
  }
  return files;
}

/**
 * Fichiers des dossiers hors langue d'un corpus (`languageIndependentFolders`), dans l'ordre de la
 * configuration, puis chemins triés.
 * @throws Error si un dossier manque ou n'a aucun fichier `.txt`.
 */
function listLanguageIndependentFiles(webRoot: string, corpus: DivinumOfficiumCorpusConfig): CorpusFile[] {
  return listLanguageIndependentFolders(corpus).flatMap(({ domain, folder }) => {
    const files = listTextFiles(join(webRoot, domain, folder));
    if (files.length === 0) {
      throw new Error(
        `Corpus « ${corpus.sourceId} » : languageIndependentFolders sans fichier : web/www/${domain}/${folder} ` +
          '(faute de frappe, copie de Divinum Officium incomplète, ou commit changé ?).',
      );
    }
    return files.map((file) => ({ domain, file: `${folder}/${file}`, isLanguageIndependent: true }));
  });
}

/** Fichiers de `includedFolders` que retient `includedPaths` : tous, si le corpus n'en a pas. */
function selectIncludedFiles(files: CorpusFile[], corpus: DivinumOfficiumCorpusConfig): CorpusFile[] {
  const includedPaths = corpus.includedPaths;
  if (!includedPaths) return files;
  const unusedPaths = includedPaths.filter(
    (includedPath) => !files.some((entry) => isIncludedPath(`${entry.domain}/${entry.file}`, includedPath)),
  );
  if (unusedPaths.length > 0) {
    throw new Error(
      `Corpus « ${corpus.sourceId} » : includedPaths sans fichier : ${unusedPaths.join(', ')} ` +
        '(faute de frappe, dossier absent de includedFolders, ou commit de Divinum Officium changé ?).',
    );
  }
  return files.filter((entry) =>
    includedPaths.some((includedPath) => isIncludedPath(`${entry.domain}/${entry.file}`, includedPath)),
  );
}

/**
 * Fichiers lus pour un corpus, dans l'ordre de construction : domaines de `TEXT_DOMAINS` ; dans chaque
 * domaine, dossiers de `includedFolders`, puis dossiers hors langue du corpus
 * (`languageIndependentFolders`) ; dans chaque dossier, chemins avec « / » triés par le tri JavaScript
 * par défaut.
 * @param config divinum-officium.json validé : dossiers lus.
 * @param webRoot Dossier web/www de la copie de Divinum Officium.
 * @param corpus Corpus lu : dossier de langue et, s'il y en a, `includedPaths` et
 * `languageIndependentFolders`.
 * @returns Les fichiers, chacun avec son domaine.
 * @throws Error si un chemin de `includedPaths` ou un dossier hors langue ne donne aucun fichier.
 */
export function listCorpusFiles(
  config: DivinumOfficiumConfig,
  webRoot: string,
  corpus: DivinumOfficiumCorpusConfig,
): CorpusFile[] {
  const files = [
    ...selectIncludedFiles(listIncludedFolderFiles(config, webRoot, corpus.languageFolder), corpus),
    ...listLanguageIndependentFiles(webRoot, corpus),
  ];
  return TEXT_DOMAINS.flatMap((domain) => files.filter((entry) => entry.domain === domain));
}

/**
 * Fêtes fixes de 1960 : chaîne des Kalendaria de 1570 à 1960, comme en phase 0.
 * @returns Les fêtes de chaque jour (MM-JJ), la principale d'abord.
 */
function readCalendarEntries(webRoot: string): Map<string, CalendarEntry[]> {
  const entriesByMonthDay = new Map<string, CalendarEntry[]>();
  for (const edition of KALENDARIUM_EDITIONS) {
    const path = join(webRoot, 'Tabulae', 'Kalendaria', `${edition}.txt`);
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const fields = line.split('=');
      const monthDay = fields[0] ?? ''; // « split » rend toujours au moins un élément.
      if (!/^\d\d-\d\d$/.test(monthDay) || !fields[1]) continue;
      if (fields[1].startsWith('XXXXX')) {
        entriesByMonthDay.delete(monthDay);
        continue;
      }
      entriesByMonthDay.set(
        monthDay,
        fields[1].split('~').map((file, index) => ({
          file: `Sancti/${file.trim()}`,
          title: fields[2 + 2 * index] ?? '',
          rank: fields[3 + 2 * index] ?? '',
        })),
      );
    }
  }
  return entriesByMonthDay;
}

/** Entrées d'une construction, contrôlées avant de toucher à la base cible. */
type BuildInputs = {
  selectedSources: TextSource[];
  selectedCorpora: DivinumOfficiumCorpusConfig[];
  webRoot: string;
  /** Fichiers lus, par corpus retenu. */
  filesByCorpus: CorpusFile[][];
};

/**
 * Sélectionne les fiches, les corpus et les fichiers d'une construction, et contrôle la configuration.
 * @throws Error si une fiche manque, si la fiche du calendrier n'est pas retenue, ou si un chemin de
 * `includedPaths` ou un dossier hors langue ne donne aucun fichier.
 */
function selectBuildInputs(options: ContentBuildOptions): BuildInputs {
  const { config, sources, scope } = options;
  const sourceIds = new Set(sources.map((source) => source.id));
  const requiredSourceIds = new Set([
    ...config.corpora.map((corpus) => corpus.sourceId),
    config.calendarSourceId,
  ]);
  const sourceIdsWithoutSheet = [...requiredSourceIds].filter((id) => !sourceIds.has(id));
  if (sourceIdsWithoutSheet.length > 0) {
    throw new Error(`Fiche absente dans content/sources : ${sourceIdsWithoutSheet.join(', ')}.`);
  }
  // Liste blanche : seuls les statuts publiables entrent dans la base publique. Les fiches de la bibliothèque n'ont rien
  // à y faire : l'app nommerait leurs livres comme sources du latin.
  const selectedSources = sources.filter(
    (source) =>
      requiredSourceIds.has(source.id) &&
      (scope === 'private' || isPublishableRightsStatus(source.rightsStatus)),
  );
  const selectedSourceIds = new Set(selectedSources.map((source) => source.id));
  if (!selectedSourceIds.has(config.calendarSourceId)) {
    throw new Error(
      `Le calendrier dépend de la fiche « ${config.calendarSourceId} » (calendarSourceId), qui n'est pas ` +
        `retenue pour la base ${scope === 'private' ? 'privée' : 'publique'} : statut non publiable. ` +
        'Pas de calendrier vide en silence : change calendarSourceId ou le statut de la fiche.',
    );
  }
  const selectedCorpora = config.corpora.filter((corpus) => selectedSourceIds.has(corpus.sourceId));
  const webRoot = join(options.cacheDirectory, 'web', 'www');
  const filesByCorpus = selectedCorpora.map((corpus) => listCorpusFiles(config, webRoot, corpus));
  return { selectedSources, selectedCorpora, webRoot, filesByCorpus };
}

/** Copie les fiches retenues dans la table `sources`. */
function insertSources(database: DatabaseSync, sources: readonly TextSource[]): void {
  const insertSource = database.prepare(
    `INSERT INTO sources (id, name, authors, edition, url, license, rights_status, proof, digital_file,
       note, reviewer, reviewed_on)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const source of sources) {
    insertSource.run(
      source.id,
      source.name,
      JSON.stringify(source.authors),
      source.edition,
      source.url,
      source.license,
      source.rightsStatus,
      source.proof,
      source.digitalFile,
      source.note,
      source.review?.reviewer ?? null,
      source.review?.reviewedOn ?? null,
    );
  }
}

/** État partagé par l'insertion des textes de tous les corpus. */
type TextInsertion = {
  insertText: ReturnType<DatabaseSync['prepare']>;
  config: DivinumOfficiumConfig;
  exclusionCounter: ExclusionCounter;
  flaggedTexts: FlaggedText[];
  checkedTextCount: number;
};

/** Une section à écrire, son texte résolu, son corpus et son rapport. */
type SectionToStore = {
  corpusConfig: DivinumOfficiumCorpusConfig;
  report: CorpusBuildReport;
  domain: TextDomain;
  file: string;
  section: Pick<CorpusSection, 'name' | 'variantCondition'>;
  resolved: ResolvedSection;
  position: number;
};

function createCorpusReport(corpusConfig: DivinumOfficiumCorpusConfig): CorpusBuildReport {
  return {
    sourceId: corpusConfig.sourceId,
    language: corpusConfig.language,
    textCount: 0,
    dayDependentTextCount: 0,
    missingReferenceCount: 0,
    missingReferenceExamples: [],
    rejectedSubstitutions: [],
    domainReferences: [],
    textsWithMissingReferenceMarker: 0,
    excludedTextCounts: { file: 0, sectionName: 0, section: 0 },
  };
}

/** Sections à écrire pour un fichier : ses sections, ou son préambule s'il n'en a pas. */
function listSectionsToStore(
  corpus: DivinumOfficiumCorpus,
  domain: TextDomain,
  file: string,
): CorpusSection[] {
  const sections = corpus.listSections(domain, file);
  if (sections.length) return sections;
  // Psaumes, ordinaire de la messe… : fichiers sans en-tête de section.
  const preamble = corpus.readFile(domain, file)?.find((section) => section.name === PREAMBLE_SECTION_NAME);
  return preamble ? [preamble] : [];
}

/** Insère une ligne de `texts`. Une clé en double arrête la construction avec la clé fautive. */
function insertTextRow(
  insertion: TextInsertion,
  entry: SectionToStore,
  text: string,
  isDayDependent: boolean,
): void {
  const { domain, file, section, position, corpusConfig } = entry;
  try {
    insertion.insertText.run(
      domain,
      file,
      section.name,
      section.variantCondition,
      corpusConfig.language,
      position,
      isDayDependent ? 1 : 0,
      text,
      corpusConfig.sourceId,
    );
  } catch (error) {
    if (!describeError(error).includes('UNIQUE')) throw error;
    throw new Error(
      `Clé en double : ${domain}/${file} [${section.name}], variante « ${section.variantCondition} », ` +
        `langue « ${corpusConfig.language} », corpus « ${corpusConfig.sourceId} ». Deux corpus de même ` +
        'langue lisent-ils le même fichier ? Limite-les par includedPaths.',
    );
  }
}

/** Contrôle de langue d'un texte latin écrit ; un texte déclenché va dans le rapport. */
function checkStoredTextLanguage(insertion: TextInsertion, entry: SectionToStore, text: string): void {
  if (entry.corpusConfig.language !== LANGUAGE_CHECKED) return;
  insertion.checkedTextCount++;
  const check = checkTextLanguage(text);
  if (!check.suspectedLanguage) return;
  insertion.flaggedTexts.push({
    domain: entry.domain,
    file: entry.file,
    section: entry.section.name,
    variantCondition: entry.section.variantCondition,
    language: entry.corpusConfig.language,
    suspectedLanguage: check.suspectedLanguage,
    markerCount: countSuspectedLanguageMarkers(check, check.suspectedLanguage),
    wordCount: check.wordCount,
  });
}

/** Écarte une section résolue (vide ou exclue), ou l'écrit. */
function storeSection(insertion: TextInsertion, entry: SectionToStore): void {
  const { report, domain, file, section, resolved } = entry;
  if (!resolved.text.trim()) return;
  const exclusion = matchExclusionRule(insertion.config.exclusions, { domain, file, section: section.name });
  if (exclusion) {
    insertion.exclusionCounter.record(exclusion);
    report.excludedTextCounts[exclusion.kind]++;
    return;
  }
  insertTextRow(insertion, entry, resolved.text, resolved.isDayDependent);
  report.textCount++;
  if (resolved.isDayDependent) report.dayDependentTextCount++;
  if (resolved.text.includes(MISSING_REFERENCE_MARKER_PREFIX)) report.textsWithMissingReferenceMarker++;
  checkStoredTextLanguage(insertion, entry, resolved.text);
}

/**
 * Fichiers écrits dans la base pour une langue, « domaine/fichier » : ceux de tous les corpus de cette
 * langue. Le moteur de la phase 2 lira un renvoi gardé dans les textes de sa langue.
 * @param inputs Corpus retenus et leurs fichiers.
 * @param language Langue du corpus en cours.
 */
function listStoredFiles(inputs: BuildInputs, language: string): Set<string> {
  const storedFiles = new Set<string>();
  inputs.selectedCorpora.forEach((corpusConfig, index) => {
    if (corpusConfig.language !== language) return;
    for (const { domain, file } of inputs.filesByCorpus[index]!) storedFiles.add(`${domain}/${file}`);
  });
  return storedFiles;
}

/**
 * Écrit les textes d'un corpus et rend son rapport.
 * @param storedFiles Fichiers écrits dans la base pour la langue du corpus (`listStoredFiles`).
 */
function insertCorpusTexts(
  insertion: TextInsertion,
  webRoot: string,
  corpusConfig: DivinumOfficiumCorpusConfig,
  files: readonly CorpusFile[],
  storedFiles: ReadonlySet<string>,
): CorpusBuildReport {
  const corpus = new DivinumOfficiumCorpus(webRoot, corpusConfig.languageFolder, storedFiles);
  const report = createCorpusReport(corpusConfig);
  for (const { domain, file, isLanguageIndependent } of files) {
    const origin = { corpusConfig, report, domain, file };
    if (isLanguageIndependent) {
      const section = { name: PREAMBLE_SECTION_NAME, variantCondition: '' };
      const resolved = corpus.readLanguageIndependentFile(domain, file);
      storeSection(insertion, { ...origin, section, resolved, position: 0 });
      continue;
    }
    listSectionsToStore(corpus, domain, file).forEach((section, position) => {
      const resolved = corpus.resolveSection(domain, file, section);
      storeSection(insertion, { ...origin, section, resolved, position });
    });
  }
  report.missingReferenceCount = corpus.missingReferences.size;
  report.missingReferenceExamples = [...corpus.missingReferences].slice(0, MAX_MISSING_REFERENCE_EXAMPLES);
  report.rejectedSubstitutions = [...corpus.rejectedSubstitutions];
  report.domainReferences = [...corpus.domainReferences];
  return report;
}

/**
 * Écrit les textes de tous les corpus retenus.
 * @throws Error si un élément de règle d'exclusion n'a écarté aucune ligne.
 */
function insertTexts(
  database: DatabaseSync,
  config: DivinumOfficiumConfig,
  inputs: BuildInputs,
): { corpusReports: CorpusBuildReport[]; flaggedTexts: FlaggedText[]; checkedTextCount: number } {
  const insertion: TextInsertion = {
    insertText: database.prepare(
      `INSERT INTO texts (domain, file, section, variant_condition, language, position, is_day_dependent,
         content, source_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    config,
    exclusionCounter: new ExclusionCounter(config.exclusions),
    flaggedTexts: [],
    checkedTextCount: 0,
  };
  const corpusReports = inputs.selectedCorpora.map((corpusConfig, index) =>
    insertCorpusTexts(
      insertion,
      inputs.webRoot,
      corpusConfig,
      inputs.filesByCorpus[index]!,
      listStoredFiles(inputs, corpusConfig.language),
    ),
  );
  const ineffectiveExclusions = describeIneffectiveExclusions(
    insertion.exclusionCounter.listIneffectiveElements(),
  );
  if (ineffectiveExclusions) throw new Error(ineffectiveExclusions);
  return {
    corpusReports,
    flaggedTexts: insertion.flaggedTexts,
    checkedTextCount: insertion.checkedTextCount,
  };
}

/**
 * Écrit le calendrier et contrôle la langue de ses titres.
 * @returns Les chiffres du calendrier et les titres déclenchés.
 */
function insertCalendarEntries(
  database: DatabaseSync,
  webRoot: string,
  calendarSourceId: string,
): { entryCount: number; dayCount: number; flaggedTitles: FlaggedCalendarTitle[] } {
  const calendarEntriesByMonthDay = readCalendarEntries(webRoot);
  const insertCalendarEntry = database.prepare(
    'INSERT INTO calendar_entries (month_day, position, file, title, rank, source_id) VALUES (?, ?, ?, ?, ?, ?)',
  );
  let entryCount = 0;
  const flaggedTitles: FlaggedCalendarTitle[] = [];
  for (const [monthDay, entries] of [...calendarEntriesByMonthDay].sort()) {
    entries.forEach((entry, position) => {
      insertCalendarEntry.run(monthDay, position, entry.file, entry.title, entry.rank, calendarSourceId);
      entryCount++;
      const check = checkTextLanguage(entry.title);
      if (!check.suspectedLanguage) return;
      flaggedTitles.push({
        monthDay,
        position,
        file: entry.file,
        suspectedLanguage: check.suspectedLanguage,
        markerCount: countSuspectedLanguageMarkers(check, check.suspectedLanguage),
        wordCount: check.wordCount,
      });
    });
  }
  return { entryCount, dayCount: calendarEntriesByMonthDay.size, flaggedTitles };
}

/**
 * Écrit `metadata`, en dernier, après le calcul de l'empreinte.
 * @returns L'empreinte du contenu.
 */
function writeMetadata(database: DatabaseSync, options: ContentBuildOptions): string {
  const contentFingerprint = computeContentFingerprint(database);
  const languages = database
    .prepare('SELECT DISTINCT language FROM texts ORDER BY language')
    .all()
    .map((row) => String(row.language));
  const textCount = Number(database.prepare('SELECT count(*) AS n FROM texts').get()?.n);
  const metadata: Record<ContentMetadataName, string> = {
    schema_version: String(CONTENT_DATABASE_SCHEMA_VERSION),
    database_kind: options.scope,
    built_at: options.builtAt,
    vigilia_commit: options.vigiliaCommit,
    divinum_officium_repository: options.config.repositoryUrl,
    divinum_officium_commit: options.config.commit,
    languages: JSON.stringify(languages),
    text_count: String(textCount),
    content_fingerprint: contentFingerprint,
  };
  const insertMetadata = database.prepare('INSERT INTO metadata (name, value) VALUES (?, ?)');
  for (const [name, value] of Object.entries(metadata)) insertMetadata.run(name, value);
  return contentFingerprint;
}

/** Écrit tout le contenu dans une base ouverte, schéma déjà créé, transaction ouverte. */
function writeContent(
  database: DatabaseSync,
  options: ContentBuildOptions,
  inputs: BuildInputs,
): ContentBuildReport {
  const { config } = options;
  insertSources(database, inputs.selectedSources);
  const texts = insertTexts(database, config, inputs);
  const calendar = insertCalendarEntries(database, inputs.webRoot, config.calendarSourceId);
  const temporalSubstitutions = insertTemporalSubstitutions(
    database,
    inputs.webRoot,
    config.calendarSourceId,
  );
  const contentFingerprint = writeMetadata(database, options);
  return {
    databaseKind: options.scope,
    databasePath: describeRepositoryPath(options.databasePath, options.repositoryRoot),
    schemaVersion: CONTENT_DATABASE_SCHEMA_VERSION,
    divinumOfficiumCommit: config.commit,
    contentFingerprint,
    corpora: texts.corpusReports,
    calendarEntryCount: calendar.entryCount,
    calendarDayCount: calendar.dayCount,
    temporalSubstitutions,
    languageCheck: {
      checkedTextCount: texts.checkedTextCount,
      flaggedTexts: texts.flaggedTexts,
      checkedTitleCount: calendar.entryCount,
      flaggedTitles: calendar.flaggedTitles,
    },
  };
}

/**
 * Construit une base de contenu au schéma courant (`CONTENT_DATABASE_SCHEMA_VERSION`).
 *
 * Ordre d'insertion, donc des `id` : corpus dans l'ordre de `corpora`, domaines de `TEXT_DOMAINS`,
 * dossiers de `includedFolders` puis dossiers hors langue, fichiers triés avec « / », sections dans
 * l'ordre de `listSections`.
 * @param options Configuration, copie de Divinum Officium, fiches, usage, base à écrire, date, commit.
 * @returns Le rapport de la construction (non écrit sur le disque).
 * @throws Error en français : fiche absente, calendrier non retenu, clé en double, exclusion sans effet,
 * remplacement du temporal non prévu ou sans fichier…
 */
export function buildContentDatabase(options: ContentBuildOptions): ContentBuildReport {
  // Contrôle de la configuration avant de toucher à la base cible.
  const inputs = selectBuildInputs(options);
  const { databasePath } = options;
  mkdirSync(dirname(databasePath), { recursive: true });
  rmSync(databasePath, { force: true });
  const database = new DatabaseSync(databasePath);
  let isOpen = true;
  let isInTransaction = false;
  try {
    database.exec('PRAGMA foreign_keys = ON;');
    database.exec(CONTENT_DATABASE_SCHEMA_SQL);
    database.exec('BEGIN');
    isInTransaction = true;
    const report = writeContent(database, options, inputs);
    database.exec('COMMIT');
    isInTransaction = false;
    database.exec('VACUUM');
    database.close();
    isOpen = false;
    return report;
  } catch (error) {
    if (isOpen) {
      if (isInTransaction) database.exec('ROLLBACK');
      database.close();
    }
    // Pas de base à moitié construite : elle tromperait les tests et verifier-droits.
    rmSync(databasePath, { force: true });
    throw error;
  }
}

/**
 * Chemin du rapport, à côté de la base : public.sqlite → public-report.json.
 * @param databasePath Chemin de la base.
 * @returns Le chemin du rapport.
 */
export function describeReportPath(databasePath: string): string {
  return databasePath.replace(/\.sqlite$/, '') + '-report.json';
}

/**
 * Construit la base de ce dépôt (publique ou privée), écrit le rapport à côté d'elle et le rend.
 * La copie de Divinum Officium doit être prête : cette fonction ne télécharge rien.
 * @param scope `public` : content/build/public.sqlite ; `private` : content/private/prive.sqlite.
 * @param paths Chemins du dépôt (ce dépôt par défaut).
 */
export function buildRepositoryContent(
  scope: DivinumOfficiumScope,
  paths: ContentPaths = DEFAULT_CONTENT_PATHS,
): { report: ContentBuildReport; reportPath: string } {
  const config = readDivinumOfficiumConfig(paths.divinumOfficiumConfig);
  const sources = loadTextSources(paths.sourcesDirectory);
  // La base privée va dans content/private/, jamais dans content/build/.
  const databasePath = scope === 'private' ? paths.privateDatabase : paths.publicDatabase;
  const report = buildContentDatabase({
    config,
    cacheDirectory: paths.divinumOfficiumCache,
    sources,
    scope,
    databasePath,
    builtAt: formatBuiltAt(new Date()),
    vigiliaCommit: describeVigiliaCommit(paths.repositoryRoot),
    repositoryRoot: paths.repositoryRoot,
  });
  const reportPath = describeReportPath(databasePath);
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  return { report, reportPath };
}
