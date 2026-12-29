/**
 * Processus mesuré (`measure-liturgy.ts` le lance, une fois par mode de Node) : ouvre la base, mesure le
 * moteur (jour et messe, ou les huit heures) sous les réglages par défaut (politique `current`), écrit le
 * résultat en JSON sur la sortie standard, avec ce qui montre son mode (`hasWebAssembly`, que contrôle
 * `readWorkerMeasurement`). Il ne charge que le moteur et le lecteur, comme l'app. En échec : le message
 * sur la sortie d'erreur, code 1.
 *
 * Arguments : base, première année, dernière année, ce qui est mesuré (`day` ou `hours`).
 */
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import {
  composeMass,
  computeHour,
  computeLiturgicalDay,
  DEFAULT_ENGINE_SETTINGS,
  planMass,
  type CivilDate,
  type MassPlan,
  type OfficeHour,
} from '@vigilia/liturgy-engine';
import type { WorkerHoursMeasurement, WorkerMeasurement } from './measure-command.ts';
import {
  createCountingLookup,
  createCountingRows,
  listMeasuredDays,
  measureEngine,
  type OpenedMeasuredEngine,
  type ReadingCounters,
} from './measure-engine.ts';
import { measureHours } from './measure-hours.ts';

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

/** Instantané du calendrier et moteur des heures, dont chaque lecture est comptée. */
function readHoursEngine(database: OpenedContentDatabase, counters: ReadingCounters) {
  const rows = createCountingRows(database.rows, counters, now);
  const data = readCalendarData(rows);
  const createEngine = () => {
    const texts = createCountingLookup(createTextLookup(rows), counters);
    const input = { data, texts, settings: DEFAULT_ENGINE_SETTINGS };
    return { computeHour: (date: CivilDate, hour: OfficeHour) => computeHour(date, hour, input) };
  };
  return { contentFingerprint: data.contentFingerprint, createEngine };
}

const [base, firstYear, lastYear, subject] = process.argv.slice(2);
try {
  const days = listMeasuredDays(Number(firstYear), Number(lastYear));
  const host = { now, openDatabase: () => openContentDatabase(base!), readHeapBytes };
  const measured =
    subject === 'hours'
      ? measureHours(days, { ...host, readEngine: readHoursEngine })
      : measureEngine(days, { ...host, readEngine });
  const hasWebAssembly = 'WebAssembly' in globalThis;
  const measurement: WorkerMeasurement | WorkerHoursMeasurement = { ...measured, hasWebAssembly };
  process.stdout.write(JSON.stringify(measurement));
} catch (error) {
  process.stderr.write(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
