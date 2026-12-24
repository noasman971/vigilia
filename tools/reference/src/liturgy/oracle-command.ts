/**
 * Ligne de commande de l'oracle (`npm run liturgie:oracle`) : lecture des options, jugement de la
 * comparaison des empreintes, codes de sortie (ADR 0008, sections 8.2 et 8.9). Sans effet de bord :
 * `run-liturgy-oracle.ts` lance l'oracle et affiche.
 */
import { resolveRepositoryPath } from '../paths.ts';
import { compareLineFingerprints, type LineFingerprintsFile } from './oracle-fingerprints.ts';

/** Codes de sortie de la commande. */
export const ORACLE_EXIT_CODES = {
  /** Tout va bien. */
  success: 0,
  /** Diagnostic non nul, empreintes qui diffèrent, sortie d'un seul côté de la comparaison. */
  problem: 1,
  /** Exécution impossible : copie, Perl, option, sortie invalide, comparaison sans objet. */
  impossible: 2,
} as const;

/** Rappel de l'usage, ajouté aux erreurs d'options. */
export const ORACLE_USAGE =
  'Usage : npm run liturgie:oracle [-- --from <année> --to <année> --propers --ordinary --jobs <n> ' +
  '--output <dossier> --force --compare-fingerprints <fichier>]';

/** Années par défaut : celles de la comparaison (ADR 0008, section 8.8). */
export const DEFAULT_ORACLE_YEARS = { first: 2020, last: 2050 } as const;

/** Années acceptées : calendrier grégorien, comme `transfer-tables.pl`. */
const MIN_YEAR = 1583;
const MAX_YEAR = 9999;

/** Options de la ligne de commande. */
export type OracleCommandOptions = {
  firstYear: number;
  lastYear: number;
  shouldIncludePropers: boolean;
  shouldIncludeOrdinary: boolean;
  jobs: number;
  /** Dossier des sorties, absolu. */
  output: string;
  isForced: boolean;
  /** Fichier d'empreintes de référence (absolu), ou `null`. */
  compareFingerprintsPath: string | null;
  /** Lancer l'oracle (faux quand `--compare-fingerprints` est seul, avec au plus `--output`). */
  isRunRequested: boolean;
};

const VALUE_OPTIONS = ['--from', '--to', '--jobs', '--output', '--compare-fingerprints'] as const;
type ValueOption = (typeof VALUE_OPTIONS)[number];

function isValueOption(name: string | undefined): name is ValueOption {
  return VALUE_OPTIONS.some((option) => option === name);
}

function readInteger(name: string, value: string, min: number, max: number): number {
  const number = /^\d+$/u.test(value) ? Number(value) : Number.NaN;
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new Error(`${name} : entier de ${min} à ${max} attendu, reçu « ${value} ».\n${ORACLE_USAGE}`);
  }
  return number;
}

function applyValueOption(options: OracleCommandOptions, name: ValueOption, value: string): void {
  if (name === '--from') options.firstYear = readInteger(name, value, MIN_YEAR, MAX_YEAR);
  else if (name === '--to') options.lastYear = readInteger(name, value, MIN_YEAR, MAX_YEAR);
  else if (name === '--jobs') options.jobs = readInteger(name, value, 1, 256);
  else if (name === '--output') options.output = resolveRepositoryPath(value);
  else options.compareFingerprintsPath = resolveRepositoryPath(value);
}

function createDefaultOptions(defaults: { jobs: number; output: string }): OracleCommandOptions {
  return {
    firstYear: DEFAULT_ORACLE_YEARS.first,
    lastYear: DEFAULT_ORACLE_YEARS.last,
    shouldIncludePropers: false,
    shouldIncludeOrdinary: false,
    jobs: defaults.jobs,
    output: defaults.output,
    isForced: false,
    compareFingerprintsPath: null,
    isRunRequested: false,
  };
}

/** Option sans valeur ; faux si le nom n'en est pas une. */
function applyFlagOption(options: OracleCommandOptions, name: string | undefined): boolean {
  if (name === '--propers') options.shouldIncludePropers = true;
  else if (name === '--ordinary') options.shouldIncludeOrdinary = true;
  else if (name === '--force') options.isForced = true;
  else return false;
  return true;
}

/**
 * Lit les options de la ligne de commande.
 * @param args Arguments, sans `node` ni le script.
 * @param defaults Nombre de processus et dossier des sorties par défaut.
 * @throws Error en français (avec l'usage) pour un argument inconnu, sans valeur ou hors bornes.
 */
export function readOracleCommandOptions(
  args: readonly string[],
  defaults: { jobs: number; output: string },
): OracleCommandOptions {
  const options = createDefaultOptions(defaults);
  let hasRunOption = false;
  for (let index = 0; index < args.length; index++) {
    const name = args[index];
    if (applyFlagOption(options, name)) {
      hasRunOption = true;
      continue;
    }
    const value = args[index + 1];
    if (!isValueOption(name) || value === undefined) {
      throw new Error(`Argument inconnu ou sans valeur : ${args.slice(index).join(' ')}\n${ORACLE_USAGE}`);
    }
    applyValueOption(options, name, value);
    hasRunOption ||= name !== '--compare-fingerprints' && name !== '--output';
    index++;
  }
  if (options.firstYear > options.lastYear) throw new Error(`--from après --to.\n${ORACLE_USAGE}`);
  // Seul, --compare-fingerprints compare les empreintes déjà écrites, sans relancer l'oracle.
  options.isRunRequested = hasRunOption || options.compareFingerprintsPath === null;
  return options;
}

/**
 * Années civiles demandées, dans l'ordre.
 * @param options Options lues.
 */
export function listOracleYears(options: Pick<OracleCommandOptions, 'firstYear' | 'lastYear'>): number[] {
  return Array.from(
    { length: options.lastYear - options.firstYear + 1 },
    (_, index) => options.firstYear + index,
  );
}

/** Jugement d'une comparaison d'empreintes : problèmes comptés, lignes à afficher. */
export type FingerprintsVerdict = { problemCount: number; lines: string[] };

/**
 * Juge la comparaison de deux fichiers d'empreintes par unité (`--compare-fingerprints`). Problèmes :
 * chaque jour qui diffère, chaque sortie présente d'un seul côté (elle n'est pas comparée).
 * @param reference Empreintes de référence (par exemple celles de la CI).
 * @param candidate Empreintes de ce dossier.
 * @param labels Noms affichés des deux fichiers.
 * @throws Error si les commits de Divinum Officium diffèrent, ou si aucune sortie n'est commune aux
 *   deux fichiers : la comparaison n'a pas de sens (code 2).
 */
export function judgeLineFingerprints(
  reference: LineFingerprintsFile,
  candidate: LineFingerprintsFile,
  labels: { reference: string; candidate: string },
): FingerprintsVerdict {
  if (reference.divinumOfficiumCommit !== candidate.divinumOfficiumCommit) {
    throw new Error(
      `Empreintes de deux commits de Divinum Officium : ${reference.divinumOfficiumCommit} ` +
        `(${labels.reference}) et ${candidate.divinumOfficiumCommit} (${labels.candidate}).`,
    );
  }
  const comparison = compareLineFingerprints(reference, candidate);
  if (comparison.comparedOutputs.length === 0) {
    throw new Error(`Aucune sortie commune à ${labels.reference} et ${labels.candidate} : rien à comparer.`);
  }
  const lines = [
    `Empreintes : ${reference.platform} (${labels.reference}) face à ${candidate.platform} (${labels.candidate}) ; ` +
      `${comparison.comparedOutputs.length} sortie(s) comparée(s), ${comparison.differingDays.length} jour(s) différent(s).`,
    ...comparison.onlyInReference.map(
      (name) => `  Attention, seulement dans la référence (non comparée) : ${name}`,
    ),
    ...comparison.onlyInCandidate.map((name) => `  Attention, seulement ici (non comparée) : ${name}`),
    ...comparison.differingDays.map((day) => `  ${day.date} : ${day.units.join(', ')}`),
  ];
  const problemCount =
    comparison.differingDays.length + comparison.onlyInReference.length + comparison.onlyInCandidate.length;
  return { problemCount, lines };
}

/**
 * Code de sortie d'une exécution qui a pu aller au bout.
 * @param problemCount Problèmes comptés (diagnostics, empreintes).
 */
export function chooseOracleExitCode(problemCount: number): number {
  return problemCount > 0 ? ORACLE_EXIT_CODES.problem : ORACLE_EXIT_CODES.success;
}
