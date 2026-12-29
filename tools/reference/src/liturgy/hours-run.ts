/**
 * Lance l'oracle des heures, un processus Perl par mois, et tient le manifeste à jour.
 *
 * Un mois est l'unité de reprise : huit heures par jour, environ une minute par mois sur un poste partagé.
 * Le manifeste est réécrit après chaque mois fini.
 */
import { join } from 'node:path';
import { createHoursLineReader } from './hours-line.ts';
import { checkHourWinner } from './hours-pass.ts';
import { listMonthDates } from './hours-command.ts';
import {
  findIntactOutput,
  listKeptOutputs,
  writeHoursManifest,
  type HoursCacheKey,
  type HoursManifest,
  type HoursManifestOutput,
} from './hours-manifest.ts';
import { describeHoursFileName } from './hours-paths.ts';
import {
  buildPerlEnvironment,
  parseOracleDiagnostics,
  runPerlToFile,
  selectManifestDiagnostics,
} from './run-oracle.ts';

/** Heures de l'office d'un jour. */
export const HOURS_PER_DAY = 8;

/**
 * Diagnostics qui doivent valoir 0. `repeated-parts` : une fonction a rendu deux fois une partie dite une
 * fois. `missing-prayers` : un appel « $ » sans prière de ce nom. `html-tags` : une balise que le script n'ôte
 * pas. `uncovered-lines` : une ligne qui ne vient ni du gabarit ni d'une partie de `content`, donc qu'aucune clé
 * de partie ne lirait. À part, `merged-headings` : voir `SEPARATED_HEADINGS_DIAGNOSTIC`.
 */
export const HOURS_ZERO_DIAGNOSTICS = [
  'error-units',
  'html-tags',
  'missing-prayers',
  'repeated-parts',
  'transfered-tempora-return',
  'uncovered-lines',
  'unexpected-stderr-lines',
  'unknown-commemoration-sources',
  'warning-count',
] as const;

/**
 * Étiquettes que le lecteur a rendues à leur section, noté au manifeste à côté de `merged-headings` : les étiquettes au
 * milieu d'une unité affichée. Les deux nombres doivent être égaux, sinon une étiquette est perdue. Un manifeste d'avant
 * le lot L16 ne l'a pas : il vaut alors 0.
 */
export const SEPARATED_HEADINGS_DIAGNOSTIC = 'separated-headings';

/** Contexte d'une exécution. */
export type HoursRunContext = {
  readonly perlExecutable: string;
  readonly scriptPath: string;
  /** Racine de la copie de Divinum Officium. */
  readonly cacheDirectory: string;
  readonly outputDirectory: string;
  readonly cacheKey: HoursCacheKey;
  readonly previousManifest: HoursManifest | null;
  /** `--force` : les mois demandés sont recalculés. */
  readonly isForced: boolean;
  /** Fichiers que l'office de chaque heure peut avoir ; `null` : aucun contrôle (`HoursPass.winnerPattern`). */
  readonly winnerPattern: RegExp | null;
  readonly log: (message: string) => void;
};

/** Issue d'un mois. */
export type HoursMonthOutcome = {
  readonly fileName: string;
  readonly output: HoursManifestOutput;
  readonly isReused: boolean;
};

/** Résultat d'une exécution. */
export type HoursRunResult = {
  /** Mois calculés ou repris, dans l'ordre. */
  readonly outcomes: readonly HoursMonthOutcome[];
  readonly failures: readonly { readonly fileName: string; readonly error: unknown }[];
};

/**
 * Arguments du script pour un mois.
 * @param scriptPath Script Perl.
 * @param month Mois « AAAA-MM ».
 */
export function buildHoursArguments(scriptPath: string, month: string): string[] {
  const dates = listMonthDates(month);
  return [scriptPath, '--from', dates[0]!, '--to', dates.at(-1)!];
}

/**
 * Problèmes d'une sortie : diagnostic non nul, étiquette perdue, nombre d'heures différent de huit par jour.
 * @param fileName Nom de la sortie.
 * @param output Sortie notée au manifeste.
 */
export function listHoursOutputProblems(fileName: string, output: HoursManifestOutput): string[] {
  const { diagnostics, hourCount, month } = output;
  const problems = HOURS_ZERO_DIAGNOSTICS.filter((name) => diagnostics[name] !== 0).map(
    (name) => `${fileName} : ${name} = ${diagnostics[name] ?? 'absent'} (0 attendu).`,
  );
  const merged = diagnostics['merged-headings'];
  const separated = diagnostics[SEPARATED_HEADINGS_DIAGNOSTIC] ?? 0;
  if (merged !== separated) {
    problems.push(`${fileName} : merged-headings = ${merged ?? 'absent'} (${separated} attendu).`);
  }
  const expected = listMonthDates(month).length * HOURS_PER_DAY;
  if (hourCount !== expected || diagnostics.units !== expected) {
    problems.push(
      `${fileName} : ${hourCount} heures lues, ${diagnostics.units ?? 'absent'} annoncées, ${expected} attendues.`,
    );
  }
  return problems;
}

function readLastLines(stderr: string, count: number): string {
  const lines = stderr.split(/\r?\n/u).filter((line) => line.trim() !== '');
  return lines.slice(-count).join('\n');
}

/** Calcule un mois : chaque ligne est validée, et le fichier n'est gardé que si Perl a fini sans erreur. */
async function computeMonth(month: string, context: HoursRunContext): Promise<HoursManifestOutput> {
  const fileName = describeHoursFileName(month);
  const reader = createHoursLineReader();
  let hourCount = 0;
  const run = await runPerlToFile({
    perlExecutable: context.perlExecutable,
    args: buildHoursArguments(context.scriptPath, month),
    cwd: context.cacheDirectory,
    env: buildPerlEnvironment(process.env),
    path: join(context.outputDirectory, fileName),
    onLine: (line) => {
      const hour = reader.readLine(line);
      if (hour === null) return;
      checkHourWinner(hour, context.winnerPattern);
      hourCount++;
    },
  });
  if (run.exitCode !== 0) {
    throw new Error(`Perl a rendu le code ${run.exitCode}.\n${readLastLines(run.stderr, 20)}`);
  }
  context.log(`${fileName} : ${hourCount} heures, ${(run.durationMs / 1000).toFixed(1)} s.`);
  const diagnostics = parseOracleDiagnostics(run.stderr);
  const uncoveredHours = diagnostics.texts['uncovered-hours'];
  if (uncoveredHours !== undefined) context.log(`${fileName} : lignes sans clé : ${uncoveredHours}.`);
  diagnostics.numbers[SEPARATED_HEADINGS_DIAGNOSTIC] = reader.countSeparatedHeadings();
  return { month, sha256: run.sha256, hourCount, diagnostics: selectManifestDiagnostics(diagnostics) };
}

/**
 * Traite des éléments, au plus `limit` à la fois.
 * @param items Éléments, pris dans l'ordre.
 * @param limit Travaux simultanés.
 * @param work Travail d'un élément ; il ne doit pas rejeter.
 */
export async function runWithLimit<Item>(
  items: readonly Item[],
  limit: number,
  work: (item: Item) => Promise<void>,
): Promise<void> {
  const queue = [...items];
  const runWorker = async (): Promise<void> => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runWorker));
}

/**
 * Calcule les mois demandés, ou les reprend si le manifeste les donne pour la même clé. Un mois qui échoue
 * n'arrête pas les autres.
 * @param months Mois « AAAA-MM ».
 * @param jobs Processus simultanés.
 * @param context Contexte de l'exécution.
 */
export async function runHoursMonths(
  months: readonly string[],
  jobs: number,
  context: HoursRunContext,
): Promise<HoursRunResult> {
  const outputs = listKeptOutputs(context.previousManifest, context.cacheKey);
  const outcomes: HoursMonthOutcome[] = [];
  const failures: { fileName: string; error: unknown }[] = [];
  await runWithLimit(months, jobs, async (month) => {
    const fileName = describeHoursFileName(month);
    try {
      const reused = context.isForced ? null : findIntactOutput(outputs, context.outputDirectory, fileName);
      const output = reused ?? (await computeMonth(month, context));
      outputs[fileName] = output;
      outcomes.push({ fileName, output, isReused: reused !== null });
      writeHoursManifest(context.outputDirectory, context.cacheKey, outputs);
    } catch (error) {
      failures.push({ fileName, error });
    }
  });
  outcomes.sort((left, right) => (left.fileName < right.fileName ? -1 : 1));
  return { outcomes, failures };
}
