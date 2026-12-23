/**
 * Ligne de commande de la mesure (`npm run liturgie:mesurer`, ADR 0008, section 11) : options, modes de
 * Node, budget, rapport affiché. Sans effet de bord : `measure-liturgy.ts` lance les calculs et écrit.
 *
 * Rapport seulement : un temps, même au-dessus du budget, ne donne jamais un code d'échec.
 */
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { FIRST_SUPPORTED_YEAR, LAST_SUPPORTED_YEAR } from '@vigilia/liturgy-engine';
import { formatCount } from '../fidelity-report.ts';
import { resolveRepositoryPath } from '../paths.ts';
import type { EngineMeasurement, SeriesSummary, Summary } from './measure-engine.ts';
import { DEFAULT_ORACLE_YEARS } from './oracle-command.ts';
import { DEFAULT_LITURGY_REPORT_DIRECTORY } from './oracle-paths.ts';

/** Codes de sortie de la commande : aucun ne juge un temps. */
export const MEASURE_EXIT_CODES = {
  success: 0,
  /** Mesure impossible : option, base absente ou d'une autre version, calcul en échec. */
  impossible: 2,
} as const;

/** Rappel de l'usage, ajouté aux erreurs d'options. */
export const MEASURE_USAGE =
  'Usage : npm run liturgie:mesurer [-- --from <année> --to <année> --base <base> --output <dossier>]';

/** Options de la ligne de commande (chemins absolus). */
export type MeasureCommandOptions = {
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
  /** Budget d'un jour au chaud (décision technique, ADR 0008, section 11). */
  readonly warmDayBudgetMilliseconds: number;
};

/** Modes mesurés, chacun dans son processus. */
export const MEASURE_MODES: readonly MeasureMode[] = [
  { id: 'jit', label: 'Node', nodeArguments: [], warmDayBudgetMilliseconds: 5 },
  {
    id: 'jitless',
    label: 'Node sans compilation à la volée (--jitless)',
    nodeArguments: ['--jitless'],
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
    firstYear: DEFAULT_ORACLE_YEARS.first,
    lastYear: DEFAULT_ORACLE_YEARS.last,
    base: resolveRepositoryPath(DEFAULT_CONTENT_PATHS.publicDatabase),
    output: DEFAULT_LITURGY_REPORT_DIRECTORY,
  };
  for (let index = 0; index < args.length; index += 2) {
    const value = args[index + 1];
    if (value === undefined || !applyOption(options, args[index]!, value)) {
      throw new Error(`Argument inconnu ou sans valeur : ${args.slice(index).join(' ')}\n${MEASURE_USAGE}`);
    }
  }
  if (options.firstYear > options.lastYear) {
    throw new Error(`--from (${options.firstYear}) après --to (${options.lastYear}).\n${MEASURE_USAGE}`);
  }
  return options;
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

/** Lignes d'une série au chaud. */
function describeSeries(label: string, series: SeriesSummary, budget: number): string[] {
  const slowest = series.slowestDays.map(
    ({ date, totalMilliseconds }) => `${date} (${formatMilliseconds(totalMilliseconds)})`,
  );
  return [
    `- au chaud, ${label}, ms par jour (médiane / 95e centile / maximum) : ${formatDurations(series.totalMilliseconds)} ;`,
    `  jour ${formatDurations(series.computeDayMilliseconds)} ; plan de la messe ${formatDurations(series.planMassMilliseconds)} ; ` +
      `propres ${formatDurations(series.composeMassMilliseconds)} ; dont SQL ${formatDurations(series.sqlMilliseconds)} ;`,
    `  lectures par jour : ${formatCounts(series.textLookups)} appels à TextLookup, ${formatCounts(series.sqlQueries)} requêtes SQL ;`,
    `  jours les plus lents : ${slowest.join(', ')} ;`,
    `  ${describeBudget(series.totalMilliseconds, budget)} ;`,
  ];
}

/**
 * Lignes affichées pour un mode de Node.
 * @param mode Mode mesuré.
 * @param measurement Sa mesure.
 */
export function describeMeasurement(mode: MeasureMode, measurement: EngineMeasurement): string[] {
  const { cold, warm, warmFreshTexts, heapBytes } = measurement;
  const budget = mode.warmDayBudgetMilliseconds;
  return [
    `${mode.label} :`,
    `- à froid : ${formatMilliseconds(cold.totalMilliseconds)} ms (ouverture ${formatMilliseconds(cold.openMilliseconds)}, ` +
      `instantané du calendrier ${formatMilliseconds(cold.readCalendarDataMilliseconds)}, premier jour ${formatMilliseconds(cold.firstDay.totalMilliseconds)}) ;`,
    ...describeSeries('textes gardés', warm, budget),
    ...describeSeries('textes relus chaque jour', warmFreshTexts, budget),
    `- tas en fin de série : ${(heapBytes / 1_000_000).toFixed(0)} Mo.`,
  ];
}
