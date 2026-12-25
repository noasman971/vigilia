/**
 * Ligne de commande de la mesure (`npm run liturgie:mesurer`, ADR 0008, section 11) : options, modes de
 * Node, arguments et résultat du processus mesuré, budget, rapport affiché. Sans effet de bord :
 * `measure-liturgy.ts` lance les calculs et écrit.
 *
 * Rapport seulement : un temps, même au-dessus du budget, ne donne jamais un code d'échec.
 */
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { FIRST_SUPPORTED_YEAR, LAST_SUPPORTED_YEAR, OFFICE_HOURS } from '@vigilia/liturgy-engine';
import { formatCount } from '../fidelity-report.ts';
import { resolveRepositoryPath } from '../paths.ts';
import type { EngineMeasurement, SeriesSummary, Summary } from './measure-engine.ts';
import type { HoursMeasurement, HoursSeriesSummary } from './measure-hours.ts';
import { DEFAULT_ORACLE_YEARS } from './oracle-command.ts';
import { DEFAULT_LITURGY_REPORT_DIRECTORY } from './oracle-paths.ts';

/** Codes de sortie de la commande : aucun ne juge un temps. */
export const MEASURE_EXIT_CODES = {
  success: 0,
  /** Mesure impossible : option, base absente ou d'une autre version, calcul en échec, mode non appliqué. */
  impossible: 2,
} as const;

/** Rappel de l'usage, ajouté aux erreurs d'options. */
export const MEASURE_USAGE =
  'Usage : npm run liturgie:mesurer [-- --hours --from <année> --to <année> --base <base> --output <dossier>]';

/**
 * Objectif de la spécification pour une journée, sur un téléphone de milieu de gamme (`PROMPT_CLAUDE_CODE.md`). Aucun mode
 * de Node n'est un téléphone : les durées des heures s'y comparent à titre indicatif.
 */
export const PHONE_DAY_OBJECTIVE_MILLISECONDS = 50;

/** Ce qui est mesuré : le jour et sa messe, ou les huit heures de l'office. */
export type MeasureSubject = 'day' | 'hours';

/** Options de la ligne de commande (chemins absolus). */
export type MeasureCommandOptions = {
  subject: MeasureSubject;
  firstYear: number;
  lastYear: number;
  base: string;
  output: string;
};

/** Mode de Node d'une mesure. */
export type MeasureMode = {
  readonly id: 'jit' | 'jitless';
  readonly label: string;
  /** Options de Node qui règlent la compilation à la volée. */
  readonly nodeArguments: readonly string[];
  /** WebAssembly attendu dans le processus mesuré : `--jitless` l'ôte, ce qui montre que le mode joue. */
  readonly hasWebAssembly: boolean;
  /** Budget d'un jour au chaud (décision technique, ADR 0008, section 11). */
  readonly warmDayBudgetMilliseconds: number;
};

/** Modes mesurés, chacun dans son processus. */
export const MEASURE_MODES: readonly MeasureMode[] = [
  { id: 'jit', label: 'Node', nodeArguments: [], hasWebAssembly: true, warmDayBudgetMilliseconds: 5 },
  {
    id: 'jitless',
    label: 'Node sans compilation à la volée (--jitless)',
    nodeArguments: ['--jitless'],
    hasWebAssembly: false,
    warmDayBudgetMilliseconds: 20,
  },
];

function readYear(name: string, value: string): number {
  const year = /^\d{4}$/u.test(value) ? Number(value) : Number.NaN;
  if (year >= FIRST_SUPPORTED_YEAR && year <= LAST_SUPPORTED_YEAR) return year;
  throw new Error(
    `${name} : année de ${FIRST_SUPPORTED_YEAR} à ${LAST_SUPPORTED_YEAR} attendue, reçu « ${value} ».\n${MEASURE_USAGE}`,
  );
}

function applyOption(options: MeasureCommandOptions, name: string, value: string): boolean {
  if (name === '--from') options.firstYear = readYear(name, value);
  else if (name === '--to') options.lastYear = readYear(name, value);
  else if (name === '--base') options.base = resolveRepositoryPath(value);
  else if (name === '--output') options.output = resolveRepositoryPath(value);
  else return false;
  return true;
}

/**
 * Lit les options de la ligne de commande.
 * @param args Arguments, sans `node` ni le script.
 * @throws Error en français (avec l'usage) : argument inconnu ou sans valeur, année ou plage invalide.
 */
export function readMeasureCommandOptions(args: readonly string[]): MeasureCommandOptions {
  const options: MeasureCommandOptions = {
    subject: 'day',
    firstYear: DEFAULT_ORACLE_YEARS.first,
    lastYear: DEFAULT_ORACLE_YEARS.last,
    base: resolveRepositoryPath(DEFAULT_CONTENT_PATHS.publicDatabase),
    output: DEFAULT_LITURGY_REPORT_DIRECTORY,
  };
  const valued = args.filter((argument) => argument !== '--hours');
  if (valued.length < args.length) options.subject = 'hours';
  for (let index = 0; index < valued.length; index += 2) {
    const value = valued[index + 1];
    if (value === undefined || !applyOption(options, valued[index]!, value)) {
      throw new Error(`Argument inconnu ou sans valeur : ${valued.slice(index).join(' ')}\n${MEASURE_USAGE}`);
    }
  }
  if (options.firstYear > options.lastYear) {
    throw new Error(`--from (${options.firstYear}) après --to (${options.lastYear}).\n${MEASURE_USAGE}`);
  }
  return options;
}

/** Fichiers que charge le processus mesuré. */
export type WorkerFiles = {
  /** Chargeur des sources sans types (URL), passé à `--import`. */
  readonly loaderUrl: string;
  /** Script mesuré (`measure-worker.ts`). */
  readonly workerPath: string;
};

/**
 * Arguments de Node pour le processus mesuré : options du mode d'abord, puis le script et ses arguments.
 * @param mode Mode mesuré.
 * @param files Chargeur et script.
 * @param options Base, plage, et ce qui est mesuré.
 */
export function buildWorkerArguments(
  mode: MeasureMode,
  files: WorkerFiles,
  options: MeasureCommandOptions,
): string[] {
  return [
    ...mode.nodeArguments,
    '--expose-gc',
    '--disable-warning=ExperimentalWarning',
    '--import',
    files.loaderUrl,
    files.workerPath,
    options.base,
    String(options.firstYear),
    String(options.lastYear),
    options.subject,
  ];
}

/** Ce qui montre le mode du processus mesuré. */
type WorkerMode = {
  /** Vrai si WebAssembly existe dans le processus mesuré. */
  readonly hasWebAssembly: boolean;
};

/** Ce qu'écrit le processus mesuré : la mesure, et ce qui montre son mode. */
export type WorkerMeasurement = EngineMeasurement & WorkerMode;

/** La même chose pour les heures (`--hours`). */
export type WorkerHoursMeasurement = HoursMeasurement & WorkerMode;

/** Fin du processus mesuré, telle que la rend `spawnSync`. */
export type WorkerOutcome = {
  readonly error?: Error | undefined;
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
};

/**
 * Lit la mesure du processus, ou dit pourquoi elle manque.
 * @param mode Mode demandé.
 * @param outcome Fin du processus.
 * @throws Error si le processus n'a pas démarré, a échoué, ou n'a pas tourné dans le mode demandé : sans ce
 *   contrôle, un `--jitless` perdu donnerait les durées de Node ordinaire sous le nom de l'autre mode.
 */
export function readWorkerMeasurement<Measurement extends WorkerMode = WorkerMeasurement>(
  mode: MeasureMode,
  outcome: WorkerOutcome,
): Measurement {
  if (outcome.error !== undefined) throw outcome.error;
  if (outcome.status !== 0) {
    throw new Error(`${mode.label}, code ${outcome.status} : ${outcome.stderr.trim()}`);
  }
  const measurement = JSON.parse(outcome.stdout) as Measurement;
  if (measurement.hasWebAssembly !== mode.hasWebAssembly) {
    const found = measurement.hasWebAssembly ? 'WebAssembly présent' : 'WebAssembly absent';
    throw new Error(`${mode.label} : mode non appliqué au processus mesuré (${found}).`);
  }
  return measurement;
}

/** Durée en millisecondes, une décimale, virgule française. */
export function formatMilliseconds(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

const formatDurations = (summary: Summary) =>
  [summary.median, summary.p95, summary.max].map(formatMilliseconds).join(' / ');

const formatCounts = (summary: Summary) =>
  [summary.median, summary.p95, summary.max].map((value) => formatCount(value)).join(' / ');

/** Budget face à la médiane et au 95e centile : une phrase, jamais un échec. */
function describeBudget(total: Summary, budget: number): string {
  const describe = (value: number) => (value <= budget ? 'dans le budget' : 'au-dessus du budget');
  return `budget de ${budget} ms au chaud : médiane ${describe(total.median)}, 95e centile ${describe(total.p95)}`;
}

/** Lectures et jours les plus lents d'une série. */
function describeReadings(
  series: Pick<SeriesSummary, 'textLookups' | 'sqlQueries' | 'slowestDays'>,
): string[] {
  const slowest = series.slowestDays.map(
    ({ date, totalMilliseconds }) => `${date} (${formatMilliseconds(totalMilliseconds)})`,
  );
  return [
    `  lectures par jour : ${formatCounts(series.textLookups)} appels à TextLookup, ${formatCounts(series.sqlQueries)} requêtes SQL ;`,
    `  jours les plus lents : ${slowest.join(', ')} ;`,
  ];
}

/** Lignes d'une série au chaud. */
function describeSeries(label: string, series: SeriesSummary, budget: number): string[] {
  return [
    `- au chaud, ${label}, ms par jour (médiane / 95e centile / maximum) : ${formatDurations(series.totalMilliseconds)} ;`,
    `  jour ${formatDurations(series.computeDayMilliseconds)} ; plan de la messe ${formatDurations(series.planMassMilliseconds)} ; ` +
      `propres ${formatDurations(series.composeMassMilliseconds)} ; dont SQL ${formatDurations(series.sqlMilliseconds)} ;`,
    ...describeReadings(series),
    `  ${describeBudget(series.totalMilliseconds, budget)} ;`,
  ];
}

/** Ligne du départ à froid. */
const describeCold = ({ cold }: EngineMeasurement | HoursMeasurement) =>
  `- à froid : ${formatMilliseconds(cold.totalMilliseconds)} ms (ouverture ${formatMilliseconds(cold.openMilliseconds)}, ` +
  `instantané du calendrier ${formatMilliseconds(cold.readCalendarDataMilliseconds)}, premier jour ${formatMilliseconds(cold.firstDay.totalMilliseconds)}) ;`;

/** Ligne du tas. */
const describeHeap = ({ heapBytes }: EngineMeasurement | HoursMeasurement) =>
  `- tas en fin de série : ${(heapBytes / 1_000_000).toFixed(0)} Mo.`;

/**
 * Lignes affichées pour un mode de Node.
 * @param mode Mode mesuré.
 * @param measurement Sa mesure.
 */
export function describeMeasurement(mode: MeasureMode, measurement: EngineMeasurement): string[] {
  const { warm, warmFreshTexts } = measurement;
  const budget = mode.warmDayBudgetMilliseconds;
  return [
    `${mode.label} :`,
    describeCold(measurement),
    ...describeSeries('textes gardés', warm, budget),
    ...describeSeries('textes relus chaque jour', warmFreshTexts, budget),
    describeHeap(measurement),
  ];
}

/** Une heure : ses durées, et les jours où elle n'est pas entière. */
function describeHour(hour: (typeof OFFICE_HOURS)[number], { hours, days }: HoursSeriesSummary): string {
  const { milliseconds, wholeDays } = hours[hour];
  const state =
    wholeDays === days
      ? 'entière chaque jour'
      : `ENTIÈRE : ${formatCount(wholeDays)} SUR ${formatCount(days)} JOURS`;
  return `  ${hour} : ${formatDurations(milliseconds)} (${state}) ;`;
}

/** Ce que vaut le total : rien de définitif tant qu'une heure n'est pas entière. */
function describeWholeness({ hours, days }: HoursSeriesSummary): string {
  const partial = OFFICE_HOURS.filter((hour) => hours[hour].wholeDays < days);
  if (partial.length === 0) return '  les huit heures sont entières chaque jour ;';
  const names = partial.join(', ');
  return `  TOTAL PARTIEL : heures que le moteur ne compose pas encore en entier chaque jour : ${names} ; le jour complet sera plus long ;`;
}

/**
 * Lignes affichées pour un mode de Node, mesure des heures (`--hours`).
 * @param mode Mode mesuré.
 * @param measurement Sa mesure.
 */
export function describeHoursMeasurement(mode: MeasureMode, measurement: HoursMeasurement): string[] {
  const { warmFreshTexts: series } = measurement;
  const { median, p95 } = series.totalMilliseconds;
  const compare = (value: number) => (value <= PHONE_DAY_OBJECTIVE_MILLISECONDS ? 'en dessous' : 'au-dessus');
  return [
    `${mode.label} :`,
    describeCold(measurement),
    `- au chaud, textes relus chaque jour, ms pour les huit heures d'un jour (médiane / 95e centile / maximum) : ${formatDurations(series.totalMilliseconds)} ; dont SQL ${formatDurations(series.sqlMilliseconds)} ;`,
    ...OFFICE_HOURS.map((hour) => describeHour(hour, series)),
    describeWholeness(series),
    ...describeReadings(series),
    `  objectif de ${PHONE_DAY_OBJECTIVE_MILLISECONDS} ms par jour sur un téléphone (indicatif ici) : médiane ${compare(median)}, 95e centile ${compare(p95)} ;`,
    describeHeap(measurement),
  ];
}
