// Script « liturgie:mesurer » : durée du calcul d'un jour (office, plan et propres de la première messe)
// par le moteur, à froid et au chaud, sous Node et sous « node --jitless », qui approche un téléphone
// (supposé) (ADR 0008, section 11).
//
// npm run liturgie:mesurer                             → 2020-2050, base publique
// npm run liturgie:mesurer -- --from 2026 --to 2026    → une plage plus courte
// npm run liturgie:mesurer -- --hours --from 2026 --to 2026
//                                                      → les huit heures de chaque jour (ADR 0010, lot L17)
//
// Rapport : performance.json (performance-hours.json avec --hours) dans --output (par défaut
// .cache/reference/liturgy, ignoré par Git), sans texte. La charge du processeur est écrite à côté des durées.
// Rapport seulement : aucun temps ne fait échouer. Codes de sortie (src/liturgy/measure-command.ts) :
// 0 mesure faite ; 2 mesure impossible (option, base, calcul, mode de Node non appliqué).
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, cpus, tmpdir, totalmem } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describeError } from '@vigilia/content-builder';
import {
  MEASURE_EXIT_CODES,
  MEASURE_MODES,
  PHONE_DAY_OBJECTIVE_MILLISECONDS,
  buildWorkerArguments,
  describeHoursMeasurement,
  describeMeasurement,
  readMeasureCommandOptions,
  readWorkerMeasurement,
  type MeasureCommandOptions,
  type MeasureMode,
  type MeasureSubject,
  type WorkerFiles,
  type WorkerHoursMeasurement,
  type WorkerMeasurement,
} from './liturgy/measure-command.ts';
import { listMeasuredDays } from './liturgy/measure-engine.ts';
import { computeProcessorLoad, describeProcessorLoad, type ProcessorLoad } from './liturgy/processor-load.ts';
import { describeOraclePlatform } from './liturgy/run-oracle.ts';
import {
  STRIPPED_SOURCES_LOADER_URL,
  STRIPPED_SOURCES_VARIABLE,
  writeMeasuredSources,
} from './liturgy/stripped-sources.ts';
import { formatCount } from './fidelity-report.ts';
import { describeRepositoryPath } from './paths.ts';

/** Nom de chaque rapport, dans le dossier de sortie : une mesure n'écrase pas l'autre. */
const REPORT_FILE_NAMES: Readonly<Record<MeasureSubject, string>> = {
  day: 'performance.json',
  hours: 'performance-hours.json',
};

/** Version de la forme du rapport ; 2 : `subject` et `processorLoad` (ADR 0010, lot L17). */
const REPORT_SCHEMA_VERSION = 2;

/** Processus mesuré et son chargeur. */
const WORKER_FILES: WorkerFiles = {
  loaderUrl: STRIPPED_SOURCES_LOADER_URL,
  workerPath: fileURLToPath(new URL('./liturgy/measure-worker.ts', import.meta.url)),
};

/** Mesure d'un mode, ses lignes affichées, et la charge du processeur pendant ce temps. */
type ModeResult = {
  readonly mode: MeasureMode;
  readonly measurement: WorkerMeasurement | WorkerHoursMeasurement;
  readonly lines: readonly string[];
  readonly processorLoad: ProcessorLoad | null;
};

/** Mesure un mode dans un processus neuf : le démarrage à froid en dépend. */
function runMode(mode: MeasureMode, options: MeasureCommandOptions, sourcesPath: string): ModeResult {
  const before = cpus();
  const child = spawnSync(process.execPath, buildWorkerArguments(mode, WORKER_FILES, options), {
    encoding: 'utf8',
    env: { ...process.env, [STRIPPED_SOURCES_VARIABLE]: sourcesPath },
  });
  const processorLoad = computeProcessorLoad(before, cpus());
  if (options.subject === 'hours') {
    const measurement = readWorkerMeasurement<WorkerHoursMeasurement>(mode, child);
    return { mode, measurement, lines: describeHoursMeasurement(mode, measurement), processorLoad };
  }
  const measurement = readWorkerMeasurement(mode, child);
  return { mode, measurement, lines: describeMeasurement(mode, measurement), processorLoad };
}

/** Mesure chaque mode, l'un après l'autre ; les sources sans types sont ôtées à la fin. */
function measureModes(options: MeasureCommandOptions): ModeResult[] {
  const directory = mkdtempSync(join(tmpdir(), 'vigilia-mesure-'));
  try {
    const sourcesPath = join(directory, 'sources.json');
    writeMeasuredSources(sourcesPath);
    return MEASURE_MODES.map((mode) => runMode(mode, options, sourcesPath));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/** Machine et versions, sans nom de poste ni d'utilisateur. */
function describeMachine() {
  return {
    processor: cpus()[0]?.model.trim() ?? 'inconnu',
    logicalProcessors: availableParallelism(),
    memoryGigabytes: Math.round(totalmem() / 1024 ** 3),
    platform: describeOraclePlatform(),
    nodeVersion: process.version,
    v8Version: process.versions.v8,
  };
}

/** Durée visée, écrite dans le rapport : budget du mode pour un jour, objectif du téléphone pour les heures. */
const describeTarget = (subject: MeasureSubject, { warmDayBudgetMilliseconds }: MeasureMode) =>
  subject === 'hours'
    ? { phoneDayObjectiveMilliseconds: PHONE_DAY_OBJECTIVE_MILLISECONDS }
    : { warmDayBudgetMilliseconds };

function runMeasure(options: MeasureCommandOptions): void {
  const machine = describeMachine();
  const days = listMeasuredDays(options.firstYear, options.lastYear).length;
  const subject = options.subject === 'hours' ? 'des heures de l’office' : 'du moteur';
  console.log(
    `Mesure ${subject}, ${options.firstYear}-${options.lastYear} (${formatCount(days)} jours), politique current ; ` +
      `${machine.processor}, ${machine.platform}, Node ${machine.nodeVersion}.`,
  );
  const results = measureModes(options);
  for (const { lines, processorLoad } of results) {
    for (const line of [...lines, describeProcessorLoad(processorLoad)]) console.log(line);
  }
  const report = {
    schemaVersion: REPORT_SCHEMA_VERSION,
    subject: options.subject,
    measuredAt: new Date().toISOString(),
    machine,
    range: { firstYear: options.firstYear, lastYear: options.lastYear, days },
    policy: 'current',
    modes: Object.fromEntries(
      results.map(({ mode, measurement, processorLoad }) => [
        mode.id,
        { ...describeTarget(options.subject, mode), processorLoad, ...measurement },
      ]),
    ),
  };
  mkdirSync(options.output, { recursive: true });
  const path = join(options.output, REPORT_FILE_NAMES[options.subject]);
  writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Rapport : ${describeRepositoryPath(path)}.`);
}

try {
  runMeasure(readMeasureCommandOptions(process.argv.slice(2)));
} catch (error) {
  console.error(`Mesure impossible : ${describeError(error)}`);
  process.exitCode = MEASURE_EXIT_CODES.impossible;
}
