/**
 * Mesure de performance du moteur (ADR 0008, section 11) : par jour, `computeLiturgicalDay`, `planMass`
 * et `composeMass` de la première messe ; à froid (ouverture de la base, `readCalendarData`, premier
 * jour) et au chaud, dans le même processus, deux fois :
 * - textes gardés : un seul `TextLookup` pour toute la série. Il garde ce qu'il a lu : plus la plage est
 *   longue, moins un jour relit la base, et plus la médiane baisse ;
 * - textes relus : un `TextLookup` neuf chaque jour, comme un jour ouvert pour la première fois. Cette
 *   durée ne dépend pas de la plage.
 *
 * L'horloge, l'ouverture de la base et la lecture du tas sont injectées : tout se teste sans base et
 * sans attendre. Aucun texte n'entre dans le résultat : des dates, des durées et des comptes.
 */
import type { SqlRows, TextLookup } from '@vigilia/content-reader';
import {
  convertDayOfYearToDate,
  countDaysInYear,
  formatCivilDate,
  type CivilDate,
} from '@vigilia/liturgy-engine';

/** Horloge en millisecondes (`performance.now` dans Node). */
export type Clock = () => number;

/** Lectures comptées pendant le calcul. */
export type ReadingCounters = {
  /** Appels à `TextLookup` (`findVariants`, `hasFile`), réponses gardées en mémoire comprises. */
  textLookups: number;
  /** Requêtes SQL : une section ou un fichier lus pour la première fois. */
  sqlQueries: number;
  /** Temps passé dans ces requêtes, compris dans la durée du jour. */
  sqlMilliseconds: number;
};

/** Les trois calculs d'un jour. */
export type MeasuredEngine<Plan> = {
  readonly computeDay: (date: CivilDate) => unknown;
  readonly planMass: (date: CivilDate) => Plan;
  /** Propres de la première messe du plan. */
  readonly composeFirstMass: (plan: Plan) => unknown;
};

/** Mesure d'un jour. */
export type DayMeasurement = ReadingCounters & {
  readonly date: string;
  readonly computeDayMilliseconds: number;
  readonly planMassMilliseconds: number;
  readonly composeMassMilliseconds: number;
  readonly totalMilliseconds: number;
};

/** Médiane, 95e centile et maximum, au rang le plus proche (des valeurs mesurées, jamais interpolées). */
export type Summary = { readonly median: number; readonly p95: number; readonly max: number };

/** Résumé d'une série de jours. */
export type SeriesSummary = {
  readonly days: number;
  readonly computeDayMilliseconds: Summary;
  readonly planMassMilliseconds: Summary;
  readonly composeMassMilliseconds: Summary;
  readonly totalMilliseconds: Summary;
  readonly textLookups: Summary;
  readonly sqlQueries: Summary;
  readonly sqlMilliseconds: Summary;
  /** Les jours les plus lents, du plus lent au moins lent. */
  readonly slowestDays: readonly { readonly date: string; readonly totalMilliseconds: number }[];
};

/** Nombre de jours les plus lents notés. */
export const SLOWEST_DAYS_COUNT = 5;

/** Colonnes résumées d'une série. */
const SUMMARIZED_KEYS = [
  'computeDayMilliseconds',
  'planMassMilliseconds',
  'composeMassMilliseconds',
  'totalMilliseconds',
  'textLookups',
  'sqlQueries',
  'sqlMilliseconds',
] as const;

/** Compteurs à zéro. */
export function createReadingCounters(): ReadingCounters {
  return { textLookups: 0, sqlQueries: 0, sqlMilliseconds: 0 };
}

/**
 * Accès SQL qui compte ses requêtes et leur durée.
 * @param rows Accès à la base.
 * @param counters Compteurs mis à jour.
 * @param now Horloge.
 */
export function createCountingRows(rows: SqlRows, counters: ReadingCounters, now: Clock): SqlRows {
  return {
    all: (sql, ...params) => {
      const startedAt = now();
      const result = rows.all(sql, ...params);
      counters.sqlQueries++;
      counters.sqlMilliseconds += now() - startedAt;
      return result;
    },
  };
}

/**
 * Lecture des textes qui compte ses appels.
 * @param texts Lecture des textes.
 * @param counters Compteurs mis à jour.
 */
export function createCountingLookup(texts: TextLookup, counters: ReadingCounters): TextLookup {
  return {
    findVariants: (domain, file, section, language) => {
      counters.textLookups++;
      return texts.findVariants(domain, file, section, language);
    },
    hasFile: (domain, file) => {
      counters.textLookups++;
      return texts.hasFile(domain, file);
    },
  };
}

/**
 * Tous les jours civils d'une plage d'années, dans l'ordre.
 * @param firstYear Première année.
 * @param lastYear Dernière année, comprise.
 */
export function listMeasuredDays(firstYear: number, lastYear: number): CivilDate[] {
  const days: CivilDate[] = [];
  for (let year = firstYear; year <= lastYear; year++) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear++) {
      days.push(convertDayOfYearToDate(year, dayOfYear));
    }
  }
  return days;
}

/**
 * Mesure un jour : durée de chaque calcul, lectures faites pendant ce jour.
 * @param date Jour.
 * @param engine Les trois calculs.
 * @param counters Compteurs que mettent à jour les lectures de `engine`.
 * @param now Horloge.
 */
export function measureDay<Plan>(
  date: CivilDate,
  engine: MeasuredEngine<Plan>,
  counters: ReadingCounters,
  now: Clock,
): DayMeasurement {
  const before = { ...counters };
  const startedAt = now();
  engine.computeDay(date);
  const dayComputedAt = now();
  const plan = engine.planMass(date);
  const massPlannedAt = now();
  engine.composeFirstMass(plan);
  const massComposedAt = now();
  return {
    date: formatCivilDate(date),
    computeDayMilliseconds: dayComputedAt - startedAt,
    planMassMilliseconds: massPlannedAt - dayComputedAt,
    composeMassMilliseconds: massComposedAt - massPlannedAt,
    totalMilliseconds: massComposedAt - startedAt,
    textLookups: counters.textLookups - before.textLookups,
    sqlQueries: counters.sqlQueries - before.sqlQueries,
    sqlMilliseconds: counters.sqlMilliseconds - before.sqlMilliseconds,
  };
}

/** Valeur au rang le plus proche : la plus petite qui couvre la part demandée. */
function readNearestRank(sorted: readonly number[], share: number): number {
  return sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)]!;
}

/**
 * Médiane, 95e centile et maximum.
 * @param values Valeurs mesurées, dans un ordre quelconque.
 * @throws RangeError si la liste est vide.
 */
export function summarizeValues(values: readonly number[]): Summary {
  if (values.length === 0) throw new RangeError('Aucune valeur à résumer.');
  const sorted = [...values].sort((left, right) => left - right);
  return { median: readNearestRank(sorted, 0.5), p95: readNearestRank(sorted, 0.95), max: sorted.at(-1)! };
}

/**
 * Les jours les plus lents, du plus lent au moins lent.
 * @param measurements Mesures, une par jour.
 */
export function selectSlowestDays(
  measurements: readonly Pick<DayMeasurement, 'date' | 'totalMilliseconds'>[],
): SeriesSummary['slowestDays'] {
  return [...measurements]
    .sort((left, right) => right.totalMilliseconds - left.totalMilliseconds)
    .slice(0, SLOWEST_DAYS_COUNT)
    .map(({ date, totalMilliseconds }) => ({ date, totalMilliseconds }));
}

/**
 * Résume une série de jours.
 * @param measurements Mesures, une par jour.
 * @throws RangeError si la série est vide.
 */
export function summarizeSeries(measurements: readonly DayMeasurement[]): SeriesSummary {
  const summaries = Object.fromEntries(
    SUMMARIZED_KEYS.map((key) => [key, summarizeValues(measurements.map((item) => item[key]))]),
  ) as Record<(typeof SUMMARIZED_KEYS)[number], Summary>;
  return { days: measurements.length, ...summaries, slowestDays: selectSlowestDays(measurements) };
}

/** Moteur prêt à calculer, sur une base ouverte. */
export type OpenedMeasuredEngine<Plan> = {
  /** Moteur dont la lecture des textes n'a encore rien gardé en mémoire. */
  readonly createEngine: () => MeasuredEngine<Plan>;
  readonly contentFingerprint: string;
};

/** Ce que la mesure demande à son hôte. */
export type MeasurementHost<Database, Plan> = {
  readonly now: Clock;
  readonly openDatabase: () => Database;
  /** Lit l'instantané du calendrier et prépare le moteur ; les lectures passent par les compteurs. */
  readonly readEngine: (database: Database, counters: ReadingCounters) => OpenedMeasuredEngine<Plan>;
  /** Tas encore occupé en fin de série, en octets. */
  readonly readHeapBytes: () => number;
};

/** Mesure complète d'un mode de Node. */
export type EngineMeasurement = {
  readonly contentFingerprint: string;
  readonly cold: {
    readonly openMilliseconds: number;
    readonly readCalendarDataMilliseconds: number;
    readonly firstDay: DayMeasurement;
    readonly totalMilliseconds: number;
  };
  /** Au chaud, textes gardés d'un jour à l'autre. */
  readonly warm: SeriesSummary;
  /** Au chaud, textes relus chaque jour. */
  readonly warmFreshTexts: SeriesSummary;
  readonly heapBytes: number;
};

/**
 * Mesure le moteur à froid (ouverture, instantané, premier jour), puis au chaud (les autres jours, textes
 * gardés, puis relus).
 * @param days Jours de la mesure ; le premier est celui du démarrage à froid.
 * @param host Horloge, base, moteur, tas.
 * @throws RangeError s'il y a moins de deux jours.
 */
export function measureEngine<Database, Plan>(
  days: readonly CivilDate[],
  host: MeasurementHost<Database, Plan>,
): EngineMeasurement {
  const [firstDate, ...otherDates] = days;
  if (firstDate === undefined || otherDates.length === 0) throw new RangeError('Deux jours au moins.');
  const counters = createReadingCounters();
  const startedAt = host.now();
  const database = host.openDatabase();
  const openedAt = host.now();
  const { createEngine, contentFingerprint } = host.readEngine(database, counters);
  const engine = createEngine();
  const readAt = host.now();
  const firstDay = measureDay(firstDate, engine, counters, host.now);
  const warm = otherDates.map((date) => measureDay(date, engine, counters, host.now));
  const fresh = otherDates.map((date) => measureDay(date, createEngine(), counters, host.now));
  const cold = {
    openMilliseconds: openedAt - startedAt,
    readCalendarDataMilliseconds: readAt - openedAt,
    firstDay,
    totalMilliseconds: readAt - startedAt + firstDay.totalMilliseconds,
  };
  return {
    contentFingerprint,
    cold,
    warm: summarizeSeries(warm),
    warmFreshTexts: summarizeSeries(fresh),
    heapBytes: host.readHeapBytes(),
  };
}
