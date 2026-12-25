// Mesure des huit heures d'un jour (ADR 0010, lot L17), sans base et sans attendre : horloge et moteur factices. Quelles
// heures sont entières se lit dans les heures rendues : aucun test ne suppose lesquelles le moteur compose.
import { describe, expect, it } from 'vitest';
import {
  OFFICE_HOURS,
  type CivilDate,
  type HourItem,
  type HourPart,
  type OfficeHour,
} from '@vigilia/liturgy-engine';
import { createReadingCounters, type ReadingCounters } from '../../src/liturgy/measure-engine.ts';
import {
  isWholeHour,
  measureHours,
  measureHoursDay,
  summarizeHoursSeries,
  type HoursDayMeasurement,
  type MeasuredHour,
  type MeasuredHoursEngine,
} from '../../src/liturgy/measure-hours.ts';

const part = (isAssembled: boolean, ...items: HourItem[]): HourPart => ({
  key: 'hymn',
  title: null,
  blocks: [{ title: null, items }],
  omission: null,
  isAssembled,
});
const OFFICE = { kind: 'day', commemorations: [] } as const;
const ABSENCE: HourItem = { kind: 'absence', file: 'Sancti/Fictum', section: 'Hymnus' };

/** Horloge qui n'avance que si on le lui demande. */
function createManualClock() {
  let time = 1000;
  return { now: () => time, advance: (milliseconds: number) => void (time += milliseconds) };
}

/** Moteur factice : la n-ième heure du jour prend n ms et une requête ; Laudes n'est pas entière. */
function createFakeEngine(clock: ReturnType<typeof createManualClock>, counters: ReadingCounters) {
  const computed: string[] = [];
  const engine: MeasuredHoursEngine = {
    computeHour: (date, hour) => {
      clock.advance(OFFICE_HOURS.indexOf(hour) + 1);
      counters.textLookups += 3;
      counters.sqlQueries += 1;
      counters.sqlMilliseconds += 0.5;
      computed.push(`${date.day} ${hour}`);
      return { office: OFFICE, parts: [part(hour !== 'lauds')] };
    },
  };
  return { engine, computed };
}

const HOUR_MILLISECONDS = Object.fromEntries(OFFICE_HOURS.map((hour, index) => [hour, index + 1]));
const WITHOUT_LAUDS = OFFICE_HOURS.filter((hour) => hour !== 'lauds');

describe('isWholeHour', () => {
  const isWhole = (...parts: HourPart[]) => isWholeHour({ office: OFFICE, parts });

  it('entière : au moins une partie, toutes composées, aucun texte absent', () => {
    expect(isWhole(part(true), part(true))).toBe(true);
    expect(isWhole(part(true), part(false))).toBe(false);
    expect(isWhole(part(true), part(true, ABSENCE))).toBe(false);
    expect(isWhole()).toBe(false);
  });

  it('mémoires pas encore calculées : pas entière ; le Petit Office n’en a jamais', () => {
    const parts = [part(true)];
    // Le lot L7 ôte `null` du type : la conversion compile avant et après lui.
    const uncomputed = { kind: 'day', commemorations: null } as unknown as MeasuredHour['office'];
    expect(isWholeHour({ office: uncomputed, parts })).toBe(false);
    expect(isWholeHour({ office: { kind: 'little-office' }, parts })).toBe(true);
  });
});

describe('measureHoursDay', () => {
  it('durée de chaque heure, dans l’ordre du jour ; total ; lectures de ce jour seulement', () => {
    const clock = createManualClock();
    const counters: ReadingCounters = { textLookups: 10, sqlQueries: 10, sqlMilliseconds: 10 };
    const { engine, computed } = createFakeEngine(clock, counters);
    const day = measureHoursDay({ year: 2026, month: 10, day: 7 }, engine, counters, clock.now);
    expect(day).toEqual({
      date: '2026-10-07',
      hourMilliseconds: HOUR_MILLISECONDS,
      wholeHours: WITHOUT_LAUDS,
      totalMilliseconds: 36,
      textLookups: 24,
      sqlQueries: 8,
      sqlMilliseconds: 4,
    });
    expect(computed).toEqual(OFFICE_HOURS.map((hour) => `7 ${hour}`));
  });
});

/** Jour factice : la même durée à chaque heure, sauf Prime. */
function createDay(date: string, prime: number, wholeHours: readonly OfficeHour[]): HoursDayMeasurement {
  const hourMilliseconds = Object.fromEntries(
    OFFICE_HOURS.map((hour) => [hour, hour === 'prime' ? prime : 1]),
  ) as Record<OfficeHour, number>;
  const totalMilliseconds = prime + 7;
  const readings = { textLookups: prime * 10, sqlQueries: prime * 2, sqlMilliseconds: prime / 2 };
  return { date, hourMilliseconds, wholeHours, totalMilliseconds, ...createReadingCounters(), ...readings };
}

describe('summarizeHoursSeries', () => {
  it('résume le jour et chaque heure, avec les jours où elle est entière', () => {
    const series = summarizeHoursSeries([
      createDay('2026-01-01', 4, ['prime', 'compline']),
      createDay('2026-01-02', 8, ['compline']),
      createDay('2026-01-03', 2, ['prime', 'compline']),
    ]);
    expect(series.days).toBe(3);
    expect(series.totalMilliseconds).toEqual({ median: 11, p95: 15, max: 15 });
    expect(series.textLookups).toEqual({ median: 40, p95: 80, max: 80 });
    expect(series.sqlQueries).toEqual({ median: 8, p95: 16, max: 16 });
    expect(series.sqlMilliseconds).toEqual({ median: 2, p95: 4, max: 4 });
    expect(series.slowestDays.map(({ date }) => date)).toEqual(['2026-01-02', '2026-01-01', '2026-01-03']);
    expect(Object.keys(series.hours)).toEqual([...OFFICE_HOURS]);
    expect(series.hours.prime).toEqual({ milliseconds: { median: 4, p95: 8, max: 8 }, wholeDays: 2 });
    expect(series.hours.compline).toEqual({ milliseconds: { median: 1, p95: 1, max: 1 }, wholeDays: 3 });
    expect(series.hours.matins.wholeDays).toBe(0);
  });
});

describe('measureHours', () => {
  const listDays = (count: number): CivilDate[] =>
    Array.from({ length: count }, (_, index) => ({ year: 2026, month: 1, day: index + 1 }));

  it('à froid : ouverture, instantané, premier jour ; au chaud : un moteur neuf par jour', () => {
    const clock = createManualClock();
    const computedByEngine: string[][] = [];
    const measurement = measureHours(listDays(3), {
      now: clock.now,
      openDatabase: () => clock.advance(20),
      readEngine: (_database, counters) => {
        clock.advance(100);
        const createEngine = () => {
          const { engine, computed } = createFakeEngine(clock, counters);
          computedByEngine.push(computed);
          return engine;
        };
        return { contentFingerprint: 'sha256:essai', createEngine };
      },
      readHeapBytes: () => 42,
    });
    expect(measurement).toMatchObject({
      contentFingerprint: 'sha256:essai',
      heapBytes: 42,
      cold: {
        openMilliseconds: 20,
        readCalendarDataMilliseconds: 100,
        firstDay: { date: '2026-01-01', totalMilliseconds: 36 },
        totalMilliseconds: 156,
      },
      warmFreshTexts: { days: 2, totalMilliseconds: { median: 36 }, sqlQueries: { max: 8 } },
    });
    expect(measurement.warmFreshTexts.hours.lauds.wholeDays).toBe(0);
    expect(measurement.warmFreshTexts.hours.compline.wholeDays).toBe(2);
    expect(computedByEngine).toEqual([1, 2, 3].map((day) => OFFICE_HOURS.map((hour) => `${day} ${hour}`)));
  });

  it('refuse moins de deux jours', () => {
    const host = {
      now: () => 0,
      openDatabase: () => null,
      readEngine: () => {
        throw new Error('jamais appelé');
      },
      readHeapBytes: () => 0,
    };
    expect(() => measureHours(listDays(1), host)).toThrow(RangeError);
  });
});
