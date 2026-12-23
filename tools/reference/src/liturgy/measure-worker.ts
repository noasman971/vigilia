/**
 * Processus mesuré (`measure-liturgy.ts` le lance, une fois par mode de Node) : ouvre la base, mesure le
 * moteur sous les réglages par défaut (politique `current`), écrit le résultat en JSON sur la sortie
 * standard, avec ce qui montre son mode (`hasWebAssembly`, que contrôle `readWorkerMeasurement`). Il ne
 * charge que le moteur et le lecteur, comme l'app. En échec : le message sur la sortie d'erreur, code 1.
 *
 * Arguments : base, première année, dernière année.
 */
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import {
  composeMass,
  computeLiturgicalDay,
  DEFAULT_ENGINE_SETTINGS,
  planMass,
  type CivilDate,
  type MassPlan,
} from '@vigilia/liturgy-engine';
import type { WorkerMeasurement } from './measure-command.ts';
import {
  createCountingLookup,
  createCountingRows,
  listMeasuredDays,
  measureEngine,
  type OpenedMeasuredEngine,
  type ReadingCounters,
} from './measure-engine.ts';

const now = () => performance.now();

/** Tas occupé après un ramassage complet (`--expose-gc`). */
function readHeapBytes(): number {
  globalThis.gc?.();
  return process.memoryUsage().heapUsed;
}

/** Instantané du calendrier et moteur, dont chaque lecture est comptée. */
function readEngine(
  database: OpenedContentDatabase,
  counters: ReadingCounters,
): OpenedMeasuredEngine<MassPlan> {
  const rows = createCountingRows(database.rows, counters, now);
  const data = readCalendarData(rows);
  const createEngine = () => {
    const texts = createCountingLookup(createTextLookup(rows), counters);
    return {
      computeDay: (date: CivilDate) => computeLiturgicalDay(date, data, DEFAULT_ENGINE_SETTINGS),
      planMass: (date: CivilDate) => planMass(date, data, DEFAULT_ENGINE_SETTINGS),
      composeFirstMass: (plan: MassPlan) =>
        composeMass(plan, plan.masses[0]!.massNumber, data, texts, DEFAULT_ENGINE_SETTINGS),
    };
  };
  return { contentFingerprint: data.contentFingerprint, createEngine };
}

const [base, firstYear, lastYear] = process.argv.slice(2);
try {
  const engineMeasurement = measureEngine(listMeasuredDays(Number(firstYear), Number(lastYear)), {
    now,
    openDatabase: () => openContentDatabase(base!),
    readEngine,
    readHeapBytes,
  });
  const measurement: WorkerMeasurement = {
    ...engineMeasurement,
    hasWebAssembly: 'WebAssembly' in globalThis,
  };
  process.stdout.write(JSON.stringify(measurement));
} catch (error) {
  process.stderr.write(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
