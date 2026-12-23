// Mesure du moteur, sans base et sans attendre : horloge et moteur factices.
import { describe, expect, it } from 'vitest';
import { createMemoryTextLookup, type SqlRows } from '@vigilia/content-reader';
import type { CivilDate } from '@vigilia/liturgy-engine';
import {
  createCountingLookup,
  createCountingRows,
  createReadingCounters,
  listMeasuredDays,
  measureDay,
  measureEngine,
  SLOWEST_DAYS_COUNT,
  summarizeSeries,
  summarizeValues,
  type DayMeasurement,
  type MeasuredEngine,
  type ReadingCounters,
} from '../../src/liturgy/measure-engine.ts';

/** Horloge qui n'avance que si on le lui demande. */
function createManualClock() {
  let time = 1000;
  return { now: () => time, advance: (milliseconds: number) => void (time += milliseconds) };
}

/** Plage de jours d'un mois. */
const listDays = (count: number): CivilDate[] =>
  Array.from({ length: count }, (_, index) => ({ year: 2026, month: 1, day: index + 1 }));

/** Mesure factice d'un jour, dont seule la durée totale compte. */
function createMeasurement(date: string, totalMilliseconds: number): DayMeasurement {
  return {
    date,
    computeDayMilliseconds: 1,
    planMassMilliseconds: 2,
    composeMassMilliseconds: totalMilliseconds - 3,
    totalMilliseconds,
    ...createReadingCounters(),
  };
}

describe('listMeasuredDays', () => {
  it('tous les jours de chaque année, bissextile comprise', () => {
    const days = listMeasuredDays(2024, 2025);
    expect(days).toHaveLength(366 + 365);
    expect(days[0]).toEqual({ year: 2024, month: 1, day: 1 });
    expect(days[59]).toEqual({ year: 2024, month: 2, day: 29 });
    expect(days.at(-1)).toEqual({ year: 2025, month: 12, day: 31 });
  });

  it('2020-2050 : 11 323 jours, comme l’oracle', () => {
    expect(listMeasuredDays(2020, 2050)).toHaveLength(11_323);
  });
});

describe('summarizeValues', () => {
  it('rang le plus proche : des valeurs mesurées, dans un ordre quelconque', () => {
    const values = Array.from({ length: 100 }, (_, index) => 100 - index);
    expect(summarizeValues(values)).toEqual({ median: 50, p95: 95, max: 100 });
    expect(summarizeValues([3, 1, 2])).toEqual({ median: 2, p95: 3, max: 3 });
    expect(summarizeValues([7])).toEqual({ median: 7, p95: 7, max: 7 });
  });

  it('ne trie pas la liste reçue, refuse une liste vide', () => {
    const values = [3, 1, 2];
    summarizeValues(values);
    expect(values).toEqual([3, 1, 2]);
    expect(() => summarizeValues([])).toThrow(RangeError);
  });
});

describe('summarizeSeries', () => {
  it('résume chaque colonne et nomme les jours les plus lents, du plus lent au moins lent', () => {
    const series = summarizeSeries(
      [4, 9, 5, 30, 6, 7, 8].map((total, index) => createMeasurement(`2026-01-0${index + 1}`, total)),
    );
    expect(series.days).toBe(7);
    expect(series.totalMilliseconds).toEqual({ median: 7, p95: 30, max: 30 });
    expect(series.composeMassMilliseconds.max).toBe(27);
    expect(series.slowestDays).toHaveLength(SLOWEST_DAYS_COUNT);
    expect(series.slowestDays.map((day) => day.date)).toEqual([
      '2026-01-04',
      '2026-01-02',
      '2026-01-07',
      '2026-01-06',
      '2026-01-05',
    ]);
  });
});

describe('compteurs de lectures', () => {
  it('compte chaque requête SQL et sa durée, sans changer ses lignes', () => {
    const clock = createManualClock();
    const counters = createReadingCounters();
    const rows: SqlRows = {
      all: (sql, ...params) => {
        clock.advance(4);
        return [{ sql, params }];
      },
    };
    const counting = createCountingRows(rows, counters, clock.now);
    expect(counting.all('SELECT ?', 'a', 1)).toEqual([{ sql: 'SELECT ?', params: ['a', 1] }]);
    counting.all('SELECT 1');
    expect(counters).toEqual({ textLookups: 0, sqlQueries: 2, sqlMilliseconds: 8 });
  });

  it('compte findVariants et hasFile, sans changer leurs réponses', () => {
    const counters = createReadingCounters();
    const texts = createMemoryTextLookup([
      { domain: 'missa', file: 'Sancti/10-07', section: 'Introitus', text: 'Textus primus' },
    ]);
    const counting = createCountingLookup(texts, counters);
    expect(counting.findVariants('missa', 'Sancti/10-07', 'Introitus', 'la')).toEqual(
      texts.findVariants('missa', 'Sancti/10-07', 'Introitus', 'la'),
    );
    expect(counting.hasFile('missa', 'Sancti/10-07')).toBe(true);
    expect(counting.hasFile('horas', 'Sancti/10-07')).toBe(false);
    expect(counters.textLookups).toBe(3);
  });
});

/** Moteur factice : 2 ms pour le jour, 3 pour le plan, 5 pour les propres, dont une requête de 1 ms. */
function createFakeEngine(clock: ReturnType<typeof createManualClock>, counters: ReadingCounters) {
  const composed: string[] = [];
  const engine: MeasuredEngine<string> = {
    computeDay: () => clock.advance(2),
    planMass: (date) => {
      clock.advance(3);
      return `plan ${date.day}`;
    },
    composeFirstMass: (plan) => {
      clock.advance(5);
      counters.textLookups += 2;
      counters.sqlQueries += 1;
      counters.sqlMilliseconds += 1;
      composed.push(plan);
    },
  };
  return { engine, composed };
}

describe('measureDay', () => {
  it('durée de chaque calcul, lectures de ce jour seulement, plan passé à la composition', () => {
    const clock = createManualClock();
    const counters: ReadingCounters = { textLookups: 10, sqlQueries: 10, sqlMilliseconds: 10 };
    const { engine, composed } = createFakeEngine(clock, counters);
    expect(measureDay({ year: 2026, month: 10, day: 7 }, engine, counters, clock.now)).toEqual({
      date: '2026-10-07',
      computeDayMilliseconds: 2,
      planMassMilliseconds: 3,
      composeMassMilliseconds: 5,
      totalMilliseconds: 10,
      textLookups: 2,
      sqlQueries: 1,
      sqlMilliseconds: 1,
    });
    expect(composed).toEqual(['plan 7']);
  });
});

describe('measureEngine', () => {
  it('à froid : ouverture, instantané, premier jour ; au chaud : les autres jours, deux fois', () => {
    const clock = createManualClock();
    const composedByEngine: string[][] = [];
    const measurement = measureEngine(listDays(4), {
      now: clock.now,
      openDatabase: () => clock.advance(20),
      readEngine: (_database, counters) => {
        clock.advance(100);
        counters.sqlQueries += 50;
        return {
          contentFingerprint: 'sha256:essai',
          createEngine: () => {
            const { engine, composed } = createFakeEngine(clock, counters);
            composedByEngine.push(composed);
            return engine;
          },
        };
      },
      readHeapBytes: () => 42,
    });
    expect(measurement.contentFingerprint).toBe('sha256:essai');
    expect(measurement.cold).toMatchObject({
      openMilliseconds: 20,
      readCalendarDataMilliseconds: 100,
      firstDay: { date: '2026-01-01', totalMilliseconds: 10, sqlQueries: 1 },
      totalMilliseconds: 130,
    });
    expect(measurement.warm).toMatchObject({ days: 3, sqlQueries: { median: 1, p95: 1, max: 1 } });
    expect(measurement.warmFreshTexts).toMatchObject({ days: 3, totalMilliseconds: { median: 10 } });
    expect(measurement.heapBytes).toBe(42);
    // Un moteur pour le premier jour et la série aux textes gardés, puis un moteur neuf par jour.
    expect(composedByEngine).toEqual([
      ['plan 1', 'plan 2', 'plan 3', 'plan 4'],
      ['plan 2'],
      ['plan 3'],
      ['plan 4'],
    ]);
  });

  it('refuse moins de deux jours : rien à mesurer au chaud', () => {
    const host = {
      now: () => 0,
      openDatabase: () => null,
      readEngine: () => {
        throw new Error('jamais appelé');
      },
      readHeapBytes: () => 0,
    };
    expect(() => measureEngine(listDays(1), host)).toThrow(RangeError);
  });
});
