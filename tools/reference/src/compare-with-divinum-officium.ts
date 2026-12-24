// Script « contenu:comparer » : compare les textes latins de la base à ceux du moteur Perl de
// Divinum Officium, version « Rubrics 1960 - 1960 », au commit épinglé (ADR 0007, section 6).
//
// npm run contenu:comparer                          → base publique, rapports complets
// npm run contenu:comparer -- --base .cache/reference/public-phase-0.sqlite --output .cache/reference/fidelity/phase-0
// npm run contenu:comparer -- --check               → summary.json seulement ; contrôle strict (CI)
// npm run contenu:comparer -- --update-expected-counts → réécrit tools/reference/expected-counts.json
//
// Rapports dans --output (par défaut .cache/reference/fidelity, ignoré par Git) : summary.json,
// differences.json et report.md. La console n'affiche que des chiffres et des clés.
// Codes de sortie : 0 succès ; 1 (avec --check) écart non classé, classement périmé, ou nombre ou
// texte marqué différent de tools/reference/expected-counts.json ; 2 comparaison impossible (Perl, base ou copie de
// Divinum Officium absents ou inutilisables, sortie de Perl vide ou avec des diagnostics de problème).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_CONTENT_PATHS,
  describeCacheProblem,
  describeError,
  formatBuiltAt,
  inspectDivinumOfficiumCache,
  listLanguageIndependentFolders,
  readDivinumOfficiumConfig,
  type DivinumOfficiumConfig,
  type LanguageIndependentFolder,
} from '@vigilia/content-builder';
import {
  applyClassifications,
  readClassifications,
  type Classification,
  type ClassificationOutcome,
} from './classifications.ts';
import {
  EXPECTED_COUNTS_UPDATE_HINT,
  describeExpectedCountMismatch,
  measureExpectedCounts,
  readExpectedCounts,
  writeExpectedCounts,
  type ExpectedCounts,
} from './expected-counts.ts';
import { COMPARED_LANGUAGE, compareWithReference, type FidelityEntry } from './fidelity-comparison.ts';
import {
  buildFidelityDifferences,
  buildFidelitySummary,
  formatCount,
  renderFidelityMarkdown,
  type FidelityRunContext,
  type FidelitySummary,
} from './fidelity-report.ts';
import {
  CLASSIFICATIONS_PATH,
  DEFAULT_FIDELITY_OUTPUT_DIRECTORY,
  DUMP_SECTIONS_SCRIPT_PATH,
  EXPECTED_COUNTS_PATH,
  describeRepositoryPath,
  resolveRepositoryPath,
} from './paths.ts';
import {
  PERL_NOT_FOUND_MESSAGE,
  locatePerl,
  runDumpSections,
  type DumpSectionsRun,
  type PerlLocation,
} from './perl-runtime.ts';
import { checkPreamblesAgainstRawFiles, type RawPreambleResult } from './raw-preamble-check.ts';
import {
  listFolderArguments,
  readDumpSectionsRun,
  type PerlDiagnostics,
  type ReferenceSection,
} from './reference-dump.ts';
import { computeFileSha256, readVigiliaDatabaseFile, type VigiliaDatabase } from './vigilia-database.ts';

/** Version des rubriques réglée dans perl/dump-sections.pl. */
const RUBRICS_VERSION = 'Rubrics 1960 - 1960';

const USAGE =
  'Usage : npm run contenu:comparer [-- --base <base> --output <dossier> --check --update-expected-counts]';

const EXIT_CHECK_FAILED = 1;
const EXIT_NOT_COMPARABLE = 2;

/**
 * Durée en secondes, arrondie au dixième.
 * @param durationMs Durée en millisecondes.
 */
function roundToTenthOfSecond(durationMs: number): number {
  return Math.round(durationMs / 100) / 10;
}

type Options = { base: string; output: string; isCheck: boolean; isUpdatingExpectedCounts: boolean };

/** Options sans valeur, et le champ qu'elles mettent à vrai. */
const FLAG_OPTIONS = {
  '--check': 'isCheck',
  '--update-expected-counts': 'isUpdatingExpectedCounts',
} as const;

function isFlagOption(name: string | undefined): name is keyof typeof FLAG_OPTIONS {
  return name !== undefined && Object.hasOwn(FLAG_OPTIONS, name);
}

function readOptions(args: string[]): Options {
  const options: Options = {
    base: DEFAULT_CONTENT_PATHS.publicDatabase,
    output: DEFAULT_FIDELITY_OUTPUT_DIRECTORY,
    isCheck: false,
    isUpdatingExpectedCounts: false,
  };
  for (let index = 0; index < args.length; index++) {
    const name = args[index];
    if (isFlagOption(name)) {
      options[FLAG_OPTIONS[name]] = true;
      continue;
    }
    const value = args[index + 1];
    if ((name !== '--base' && name !== '--output') || value === undefined) {
      throw new Error(`Argument inconnu ou sans valeur : ${args.slice(index).join(' ')}\n${USAGE}`);
    }
    if (name === '--base') options.base = resolveRepositoryPath(value);
    else options.output = resolveRepositoryPath(value);
    index++;
  }
  // Les nombres attendus sont ceux de la base publique, celle que la CI construit et compare.
  const publicDatabase = resolveRepositoryPath(DEFAULT_CONTENT_PATHS.publicDatabase);
  if (options.isUpdatingExpectedCounts && resolveRepositoryPath(options.base) !== publicDatabase) {
    throw new Error(
      `--update-expected-counts ne vaut que pour la base publique (${describeRepositoryPath(DEFAULT_CONTENT_PATHS.publicDatabase)}).`,
    );
  }
  return options;
}

function printScopeLines(summary: FidelitySummary): void {
  for (const scope of [...summary.scopes.filter((item) => item.keyCount > 0), summary.total]) {
    const counts = scope.statusCounts;
    console.log(
      `- ${scope.label} : ${formatCount(counts.identical)} identiques (dont ${formatCount(scope.conditionalIdenticalCount)} sous condition) ` +
        `sur ${formatCount(scope.comparableCount)} comparables, ` +
        `${formatCount(counts.different)} différents, ${formatCount(counts['day-dependent'])} dépendant du jour, ` +
        `${formatCount(counts['reported-missing-by-reference'])} introuvables pour DO, ` +
        `${formatCount(counts['unresolved-by-reference'])} renvois non résolus, ${formatCount(counts['missing-from-vigilia'])} absents de Vigilia, ` +
        `${formatCount(counts.excluded)} exclus, ${formatCount(counts['absent-from-reference'])} absents de Divinum Officium.`,
    );
  }
}

function printKeyLines(summary: FidelitySummary): void {
  for (const difference of summary.differences) {
    console.log(
      `  écart ${difference.status} (${difference.category}) : ${difference.domain}/${difference.file} [${difference.section}]`,
    );
  }
  for (const stale of summary.staleClassifications) {
    console.log(
      `  classement périmé (${stale.reasons.join(', ')}) : ${stale.domain}/${stale.file} [${stale.section}]`,
    );
  }
  for (const text of summary.uncomparedMissingMarkerTexts) {
    const condition = text.variantCondition === '' ? '' : ` (${text.variantCondition})`;
    console.log(
      `  marque « ⟦manquant » non comparée (${text.status}) : ${text.domain}/${text.file} [${text.section}]${condition}`,
    );
  }
}

function printSummary(summary: FidelitySummary, options: Options): void {
  console.log(
    `Comparaison avec Divinum Officium (${summary.rubricsVersion}, commit ${summary.divinumOfficium.commit.slice(0, 8)}) : ` +
      `${summary.database.path}, schéma ${summary.database.schemaVersion}, ${summary.durationSeconds} s.`,
  );
  printScopeLines(summary);
  console.log(
    `${formatCount(summary.uncomparedMissingMarkerTexts.length)} texte(s) non comparé(s) avec la marque « ⟦manquant ».`,
  );
  printKeyLines(summary);
  const outputLabel = describeRepositoryPath(options.output);
  console.log(
    options.isCheck
      ? `Chiffres dans ${outputLabel}/summary.json.`
      : `Rapports dans ${outputLabel} : summary.json, differences.json, report.md.`,
  );
}

/** Ce que la comparaison lit avant de lancer Perl. */
type ComparisonInputs = {
  config: DivinumOfficiumConfig;
  /** Dossiers hors langue du corpus latin (gabarits des heures). */
  languageIndependentFolders: LanguageIndependentFolder[];
  cacheDirectory: string;
  database: VigiliaDatabase;
  classifications: Classification[];
  /** `null` avec --update-expected-counts : le fichier sera réécrit. */
  expectedCounts: ExpectedCounts | null;
  perl: PerlLocation;
};

/**
 * Lit la base et vérifie qu'elle vient du commit épinglé.
 * @param options Options de la ligne de commande.
 * @param config divinum-officium.json.
 * @throws Error en français si la base manque ou vient d'un autre commit.
 */
function readComparedDatabase(options: Options, config: DivinumOfficiumConfig): VigiliaDatabase {
  if (!existsSync(options.base)) {
    throw new Error(`Base absente : ${describeRepositoryPath(options.base)}. Lance « npm run contenu ».`);
  }
  const database = readVigiliaDatabaseFile(options.base);
  if (database.divinumOfficiumCommit !== null && database.divinumOfficiumCommit !== config.commit) {
    throw new Error(
      `${describeRepositoryPath(options.base)} a été construite au commit ${database.divinumOfficiumCommit} de Divinum Officium, ` +
        `la copie est au commit ${config.commit}. Reconstruis la base (« npm run contenu »).`,
    );
  }
  return database;
}

/**
 * Contrôle et lit tout ce que demande la comparaison : copie de Divinum Officium au commit épinglé,
 * base au même commit, classement des écarts, nombres attendus, Perl.
 * @param options Options de la ligne de commande.
 * @throws Error en français si l'un d'eux manque ou ne convient pas.
 */
function checkComparisonInputs(options: Options): ComparisonInputs {
  const config = readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig);
  const cacheDirectory = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;
  const cacheProblem = describeCacheProblem(
    inspectDivinumOfficiumCache(config, cacheDirectory, 'public'),
    config,
    cacheDirectory,
    'public',
  );
  if (cacheProblem !== null) throw new Error(cacheProblem);
  const database = readComparedDatabase(options, config);
  const classifications = readClassifications(CLASSIFICATIONS_PATH);
  const expectedCounts = options.isUpdatingExpectedCounts ? null : readExpectedCounts(EXPECTED_COUNTS_PATH);
  const perl = locatePerl();
  if (perl === null) throw new Error(PERL_NOT_FOUND_MESSAGE);
  const languageIndependentFolders = config.corpora
    .filter((corpus) => corpus.language === COMPARED_LANGUAGE)
    .flatMap(listLanguageIndependentFolders);
  return {
    config,
    languageIndependentFolders,
    cacheDirectory,
    database,
    classifications,
    expectedCounts,
    perl,
  };
}

/** Sortie du moteur Perl, lue et contrôlée. */
type ReferenceDump = {
  run: DumpSectionsRun;
  diagnostics: PerlDiagnostics;
  referenceSections: ReferenceSection[];
};

/**
 * Lance perl/dump-sections.pl sur les dossiers lus par la base, puis lit et contrôle sa sortie.
 * @param inputs Copie de Divinum Officium, dossiers lus et Perl.
 * @throws Error en français si Perl échoue ou si sa sortie est inutilisable (`readDumpSectionsRun`).
 */
async function runReferenceDump(inputs: ComparisonInputs): Promise<ReferenceDump> {
  const run = await runDumpSections({
    perlExecutable: inputs.perl.executable,
    scriptPath: DUMP_SECTIONS_SCRIPT_PATH,
    cacheDirectory: inputs.cacheDirectory,
    folderArguments: listFolderArguments(inputs.config.includedFolders, inputs.languageIndependentFolders),
  });
  const { diagnostics, referenceSections } = readDumpSectionsRun(run);
  for (const message of diagnostics.otherMessages) console.error(`Perl : ${message}`);
  return { run, diagnostics, referenceSections };
}

/**
 * Compare chaque préambule de la base au fichier brut de la copie de Divinum Officium (do_read).
 * @param entries Résultat de la comparaison, clé par clé.
 * @param inputs Copie de Divinum Officium et dossiers hors langue.
 */
function checkRawPreambles(entries: FidelityEntry[], inputs: ComparisonInputs): RawPreambleResult[] {
  return checkPreamblesAgainstRawFiles(entries, (domain, file) => {
    const isLanguageIndependent = inputs.languageIndependentFolders.some(
      (entry) => entry.domain === domain && file.startsWith(`${entry.folder}/`),
    );
    const domainDirectory = join(inputs.cacheDirectory, 'web', 'www', domain);
    const path = join(domainDirectory, isLanguageIndependent ? '' : 'Latin', `${file}.txt`);
    return existsSync(path) ? readFileSync(path, 'utf8') : null;
  });
}

/**
 * Chiffres de Perl gardés dans summary.json : tout, sauf ses messages.
 * @param diagnostics Diagnostics lus sur l'erreur standard de Perl.
 */
function summarizeDiagnostics(diagnostics: PerlDiagnostics): FidelityRunContext['diagnostics'] {
  return {
    perlVersion: diagnostics.perlVersion,
    fileCount: diagnostics.fileCount,
    sectionCount: diagnostics.sectionCount,
    preambleCount: diagnostics.preambleCount,
    warningCount: diagnostics.warningCount,
    unitSeparatorCount: diagnostics.unitSeparatorCount,
    engineErrorLength: diagnostics.engineErrorLength,
    rawPreambleDifferences: diagnostics.rawPreambleDifferences,
  };
}

/** Résultat de la comparaison, avant les rapports. */
type ComparisonResult = {
  entries: FidelityEntry[];
  outcome: ClassificationOutcome;
  expectedCounts: ExpectedCounts;
};

/**
 * Rassemble les chiffres de la comparaison et son contexte (summary.json).
 * @param options Options de la ligne de commande.
 * @param inputs Ce que la comparaison a lu.
 * @param dump Sortie du moteur Perl.
 * @param result Entrées, écarts classés et nombres attendus.
 * @param startedAt Début de la comparaison, en millisecondes (Date.now()).
 */
function buildSummary(
  options: Options,
  inputs: ComparisonInputs,
  dump: ReferenceDump,
  result: ComparisonResult,
  startedAt: number,
): FidelitySummary {
  const { config, database, perl } = inputs;
  return buildFidelitySummary(
    {
      comparedAt: formatBuiltAt(new Date()),
      durationSeconds: roundToTenthOfSecond(Date.now() - startedAt),
      perlDurationSeconds: roundToTenthOfSecond(dump.run.durationMs),
      rubricsVersion: RUBRICS_VERSION,
      divinumOfficium: { repositoryUrl: config.repositoryUrl, commit: config.commit },
      database: {
        path: describeRepositoryPath(options.base),
        schemaVersion: database.schemaVersion,
        contentFingerprint: database.contentFingerprint,
        fileSha256: computeFileSha256(options.base),
        divinumOfficiumCommit: database.divinumOfficiumCommit,
      },
      perl: { executable: perl.executable, origin: perl.origin },
      diagnostics: summarizeDiagnostics(dump.diagnostics),
    },
    result.entries,
    result.outcome,
    checkRawPreambles(result.entries, inputs),
    result.expectedCounts,
  );
}

/**
 * Nombres attendus de cette comparaison. Avec --update-expected-counts, réécrit expected-counts.json
 * à partir de la mesure, qui devient la valeur attendue.
 * @param inputs Ce que la comparaison a lu.
 * @param entries Résultat de la comparaison, clé par clé.
 */
function settleExpectedCounts(inputs: ComparisonInputs, entries: readonly FidelityEntry[]): ExpectedCounts {
  if (inputs.expectedCounts !== null) return inputs.expectedCounts;
  const measured = measureExpectedCounts(entries);
  writeExpectedCounts(EXPECTED_COUNTS_PATH, measured);
  console.log(
    `${describeRepositoryPath(EXPECTED_COUNTS_PATH)} réécrit à partir de cette mesure : relis le diff.`,
  );
  return measured;
}

/**
 * Compare la base au moteur Perl et écrit les rapports dans le dossier de sortie.
 * @param options Options de la ligne de commande.
 * @returns Les chiffres écrits dans summary.json.
 */
async function compare(options: Options): Promise<FidelitySummary> {
  const startedAt = Date.now();
  const inputs = checkComparisonInputs(options);
  const dump = await runReferenceDump(inputs);
  const entries = compareWithReference({
    referenceSections: dump.referenceSections,
    vigiliaTexts: inputs.database.texts,
    exclusions: inputs.config.exclusions,
    languageIndependentFolders: inputs.languageIndependentFolders,
  });
  const outcome = applyClassifications(entries, inputs.classifications);
  const expectedCounts = settleExpectedCounts(inputs, entries);
  const summary = buildSummary(options, inputs, dump, { entries, outcome, expectedCounts }, startedAt);
  mkdirSync(options.output, { recursive: true });
  writeFileSync(join(options.output, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  if (!options.isCheck) {
    const differences = buildFidelityDifferences(entries, outcome);
    writeFileSync(join(options.output, 'differences.json'), `${JSON.stringify(differences, null, 1)}\n`);
    writeFileSync(join(options.output, 'report.md'), renderFidelityMarkdown(summary, differences));
  }
  return summary;
}

/**
 * Affiche ce qui fait échouer le contrôle, et rend le code de sortie.
 * @param summary Contenu de summary.json.
 * @param options Options de la ligne de commande.
 * @returns 0, ou 1 avec --check si le contrôle échoue.
 */
function reportCheckOutcome(summary: FidelitySummary, options: Options): number {
  if (summary.isCheckSuccessful) {
    console.log(
      'Chaque écart est classé ; nombres et textes marqués sont ceux de tools/reference/expected-counts.json.',
    );
    return 0;
  }
  const unclassifiedCount = summary.total.differenceCategoryCounts.unclassified;
  const staleCount = summary.staleClassifications.length;
  if (unclassifiedCount > 0 || staleCount > 0) {
    console.log(
      `${unclassifiedCount} écart(s) non classé(s), ${staleCount} classement(s) périmé(s) : ` +
        'compléter tools/reference/classifications.json (ADR 0007, section 6.5).',
    );
  }
  if (summary.expectedCountMismatches.length > 0) {
    console.log(
      `${summary.expectedCountMismatches.length} écart(s) avec tools/reference/expected-counts.json :`,
    );
    for (const mismatch of summary.expectedCountMismatches)
      console.log(`  ${describeExpectedCountMismatch(mismatch)}`);
    console.log(EXPECTED_COUNTS_UPDATE_HINT);
  }
  return options.isCheck ? EXIT_CHECK_FAILED : 0;
}

let options: Options;
try {
  options = readOptions(process.argv.slice(2));
} catch (error) {
  console.error(describeError(error));
  process.exit(EXIT_NOT_COMPARABLE);
}

try {
  const summary = await compare(options);
  printSummary(summary, options);
  process.exitCode = reportCheckOutcome(summary, options);
} catch (error) {
  console.error(`Comparaison impossible : ${describeError(error)}`);
  process.exitCode = EXIT_NOT_COMPARABLE;
}
