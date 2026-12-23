// Script « liturgie:mesurer » : durée du calcul d'un jour (office, plan et propres de la première messe)
// par le moteur, à froid et au chaud, sous Node et sous « node --jitless », qui approche un téléphone
// (supposé) (ADR 0008, section 11).
//
// npm run liturgie:mesurer                             → 2020-2050, base publique
// npm run liturgie:mesurer -- --from 2026 --to 2026    → une plage plus courte
//
// Rapport : performance.json dans --output (par défaut .cache/reference/liturgy, ignoré par Git), sans
// texte. Rapport seulement : aucun temps ne fait échouer. Codes de sortie (src/liturgy/measure-command.ts) :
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
  buildWorkerArguments,
  describeMeasurement,
  readMeasureCommandOptions,
  readWorkerMeasurement,
  type MeasureCommandOptions,
  type MeasureMode,
  type WorkerFiles,
  type WorkerMeasurement,
} from './liturgy/measure-command.ts';
import { listMeasuredDays } from './liturgy/measure-engine.ts';
import { describeOraclePlatform } from './liturgy/run-oracle.ts';
import {
  STRIPPED_SOURCES_LOADER_URL,
  STRIPPED_SOURCES_VARIABLE,
  writeMeasuredSources,
} from './liturgy/stripped-sources.ts';
import { formatCount } from './fidelity-report.ts';
import { describeRepositoryPath } from './paths.ts';

/** Nom du rapport, dans le dossier de sortie. */
const REPORT_FILE_NAME = 'performance.json';

/** Version de la forme du rapport. */
const REPORT_SCHEMA_VERSION = 1;

/** Processus mesuré et son chargeur. */
const WORKER_FILES: WorkerFiles = {
  loaderUrl: STRIPPED_SOURCES_LOADER_URL,
  workerPath: fileURLToPath(new URL('./liturgy/measure-worker.ts', import.meta.url)),
};

/** Mesure un mode dans un processus neuf : le démarrage à froid en dépend. */
function runMode(mode: MeasureMode, options: MeasureCommandOptions, sourcesPath: string): WorkerMeasurement {
  const child = spawnSync(process.execPath, buildWorkerArguments(mode, WORKER_FILES, options), {
    encoding: 'utf8',
    env: { ...process.env, [STRIPPED_SOURCES_VARIABLE]: sourcesPath },
  });
  return readWorkerMeasurement(mode, child);
}

/** Mesure chaque mode, l'un après l'autre ; les sources sans types sont ôtées à la fin. */
function measureModes(
  options: MeasureCommandOptions,
): { mode: MeasureMode; measurement: WorkerMeasurement }[] {
  const directory = mkdtempSync(join(tmpdir(), 'vigilia-mesure-'));
  try {
    const sourcesPath = join(directory, 'sources.json');
    writeMeasuredSources(sourcesPath);
    return MEASURE_MODES.map((mode) => ({ mode, measurement: runMode(mode, options, sourcesPath) }));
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

function runMeasure(options: MeasureCommandOptions): void {
  const machine = describeMachine();
  const days = listMeasuredDays(options.firstYear, options.lastYear).length;
  console.log(
    `Mesure du moteur, ${options.firstYear}-${options.lastYear} (${formatCount(days)} jours), politique current ; ` +
      `${machine.processor}, ${machine.platform}, Node ${machine.nodeVersion}.`,
  );
  const results = measureModes(options);
  for (const { mode, measurement } of results) {
    for (const line of describeMeasurement(mode, measurement)) console.log(line);
  }
  const report = {
    schemaVersion: REPORT_SCHEMA_VERSION,
    measuredAt: new Date().toISOString(),
    machine,
    range: { firstYear: options.firstYear, lastYear: options.lastYear, days },
    policy: 'current',
    modes: Object.fromEntries(
      results.map(({ mode, measurement }) => [
        mode.id,
        { warmDayBudgetMilliseconds: mode.warmDayBudgetMilliseconds, ...measurement },
      ]),
    ),
  };
  mkdirSync(options.output, { recursive: true });
  const path = join(options.output, REPORT_FILE_NAME);
  writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Rapport : ${describeRepositoryPath(path)}.`);
}

try {
  runMeasure(readMeasureCommandOptions(process.argv.slice(2)));
} catch (error) {
  console.error(`Mesure impossible : ${describeError(error)}`);
  process.exitCode = MEASURE_EXIT_CODES.impossible;
}
