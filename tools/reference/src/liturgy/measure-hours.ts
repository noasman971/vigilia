/**
 * Mesure des huit heures d'un jour (`liturgie:mesurer -- --hours` ; ADR 0010, lot L17) : par jour, `computeHour` pour
 * chaque heure, à froid (ouverture de la base, `readCalendarData`, premier jour) puis au chaud, dans le même processus.
 * Les textes sont relus chaque jour et gardés d'une heure à l'autre du même jour, comme une app qui prépare une journée.
 *
 * Une heure que le moteur ne compose pas encore en entier va plus vite qu'elle n'ira : chaque durée porte donc le nombre
 * de jours où l'heure est entière, lu dans l'heure rendue. Rien ici ne sait quelles heures le sont.
 *
 * Horloge, base et tas injectés, comme dans `measure-engine.ts`. Aucun texte n'entre dans le résultat.
 */
import {
  formatCivilDate,
  OFFICE_HOURS,
  type CivilDate,
  type ComposedHour,
  type HourOffice,
  type LittleOffice,
  type OfficeHour,
} from '@vigilia/liturgy-engine';
import {
  createReadingCounters,
  selectSlowestDays,
  summarizeValues,
  type Clock,
  type ReadingCounters,
  type SeriesSummary,
  type Summary,
} from './measure-engine.ts';

/** Ce que la mesure lit d'une heure composée : ses parties, et si ses mémoires sont calculées. */
export type MeasuredHour = Pick<ComposedHour, 'parts'> & {
  readonly office: Pick<HourOffice, 'kind' | 'commemorations'> | Pick<LittleOffice, 'kind'>;
};

/** Moteur qui calcule une heure. */
export type MeasuredHoursEngine = {
  readonly computeHour: (date: CivilDate, hour: OfficeHour) => MeasuredHour;
};

/** Mesure des huit heures d'un jour. */
export type HoursDayMeasurement = ReadingCounters & {
  readonly date: string;
  readonly hourMilliseconds: Readonly<Record<OfficeHour, number>>;
  /** Heures que le moteur a rendues entières ce jour-là. */
  readonly wholeHours: readonly OfficeHour[];
  /** Somme des huit durées. */
  readonly totalMilliseconds: number;
};

/** Résumé d'une heure sur la série. */
export type HourSummary = {
  readonly milliseconds: Summary;
  /** Jours où l'heure est entière ; moins que `days` : sa durée ne dit pas encore tout. */
  readonly wholeDays: number;
};

/** Résumé d'une série de jours. */
export type HoursSeriesSummary = Pick<
  SeriesSummary,
  'days' | 'totalMilliseconds' | 'textLookups' | 'sqlQueries' | 'sqlMilliseconds' | 'slowestDays'
> & { readonly hours: Readonly<Record<OfficeHour, HourSummary>> };

/** Mesure complète d'un mode de Node. */
export type HoursMeasurement = {
  readonly contentFingerprint: string;
  readonly cold: {
    readonly openMilliseconds: number;
    readonly readCalendarDataMilliseconds: number;
    readonly firstDay: HoursDayMeasurement;
    readonly totalMilliseconds: number;
  };
  /** Au chaud, textes relus chaque jour. */
  readonly warmFreshTexts: HoursSeriesSummary;
  readonly heapBytes: number;
};

/** Ce que la mesure demande à son hôte. */
export type HoursMeasurementHost<Database> = {
  readonly now: Clock;
  readonly openDatabase: () => Database;
  /** Lit l'instantané du calendrier ; `createEngine` rend un moteur qui n'a encore gardé aucun texte. */
  readonly readEngine: (
    database: Database,
    counters: ReadingCounters,
  ) => { readonly createEngine: () => MeasuredHoursEngine; readonly contentFingerprint: string };
  readonly readHeapBytes: () => number;
};

/** Une valeur par heure. */
function mapHours<Value>(compute: (hour: OfficeHour) => Value): Record<OfficeHour, Value> {
  return Object.fromEntries(OFFICE_HOURS.map((hour) => [hour, compute(hour)])) as Record<OfficeHour, Value>;
}

/**
 * Vrai si l'heure est entière : chaque partie composée, mémoires calculées, aucun texte absent de la base.
 * @param hour Heure composée.
 */
export function isWholeHour({ office, parts }: MeasuredHour): boolean {
  if (office.kind === 'day' && office.commemorations === null) return false;
  const hasAbsence = parts.some(({ blocks }) =>
    blocks.some(({ items }) => items.some(({ kind }) => kind === 'absence')),
  );
  return parts.length > 0 && !hasAbsence && parts.every(({ isAssembled }) => isAssembled);
}

/**
 * Mesure les huit heures d'un jour, dans l'ordre où elles se disent.
 * @param date Jour.
 * @param engine Moteur.
 * @param counters Compteurs que mettent à jour les lectures de `engine`.
 * @param now Horloge.
 */
export function measureHoursDay(
  date: CivilDate,
  engine: MeasuredHoursEngine,
  counters: ReadingCounters,
  now: Clock,
): HoursDayMeasurement {
  const before = { ...counters };
  const wholeHours: OfficeHour[] = [];
  const hourMilliseconds = mapHours((name) => {
    const startedAt = now();
    const hour = engine.computeHour(date, name);
    const milliseconds = now() - startedAt;
    if (isWholeHour(hour)) wholeHours.push(name);
    return milliseconds;
  });
  return {
    date: formatCivilDate(date),
    hourMilliseconds,
    wholeHours,
    totalMilliseconds: Object.values(hourMilliseconds).reduce((sum, value) => sum + value, 0),
    textLookups: counters.textLookups - before.textLookups,
    sqlQueries: counters.sqlQueries - before.sqlQueries,
    sqlMilliseconds: counters.sqlMilliseconds - before.sqlMilliseconds,
  };
}

/**
 * Résume une série de jours.
 * @param measurements Mesures, une par jour.
 * @throws RangeError si la série est vide.
 */
export function summarizeHoursSeries(measurements: readonly HoursDayMeasurement[]): HoursSeriesSummary {
  const summarize = (read: (day: HoursDayMeasurement) => number) => summarizeValues(measurements.map(read));
  return {
    days: measurements.length,
    totalMilliseconds: summarize((day) => day.totalMilliseconds),
    textLookups: summarize((day) => day.textLookups),
    sqlQueries: summarize((day) => day.sqlQueries),
    sqlMilliseconds: summarize((day) => day.sqlMilliseconds),
    slowestDays: selectSlowestDays(measurements),
    hours: mapHours((hour) => ({
      milliseconds: summarize((day) => day.hourMilliseconds[hour]),
      wholeDays: measurements.filter(({ wholeHours }) => wholeHours.includes(hour)).length,
    })),
  };
}

/**
 * Mesure les heures à froid (ouverture, instantané, premier jour), puis au chaud (les autres jours).
 * @param days Jours de la mesure ; le premier est celui du démarrage à froid.
 * @param host Horloge, base, moteur, tas.
 * @throws RangeError s'il y a moins de deux jours.
 */
export function measureHours<Database>(
  days: readonly CivilDate[],
  host: HoursMeasurementHost<Database>,
): HoursMeasurement {
  const [firstDate, ...otherDates] = days;
  if (firstDate === undefined || otherDates.length === 0) throw new RangeError('Deux jours au moins.');
  const counters = createReadingCounters();
  const startedAt = host.now();
  const database = host.openDatabase();
  const openedAt = host.now();
  const { createEngine, contentFingerprint } = host.readEngine(database, counters);
  const readAt = host.now();
  const firstDay = measureHoursDay(firstDate, createEngine(), counters, host.now);
  const fresh = otherDates.map((date) => measureHoursDay(date, createEngine(), counters, host.now));
  return {
    contentFingerprint,
    cold: {
      openMilliseconds: openedAt - startedAt,
      readCalendarDataMilliseconds: readAt - openedAt,
      firstDay,
      totalMilliseconds: readAt - startedAt + firstDay.totalMilliseconds,
    },
    warmFreshTexts: summarizeHoursSeries(fresh),
    heapBytes: host.readHeapBytes(),
  };
}
