/** Calcul des jours par mois, et lignes de la liste. */
import type { CalendarData } from '@vigilia/content-schema';
import type { LiturgicalDay, MassPlan } from '@vigilia/liturgy-engine';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  countFirstMonths,
  describeCalendarDay,
  listUpcomingRows,
  loadCalendarMonth,
  readRowMonth,
} from '../../../src/screens/calendar/calendar-days.ts';

const DATA: CalendarData = {
  schemaVersion: 2,
  contentFingerprint: 'essai',
  fixedEntries: new Map(),
  temporalSubstitutions: new Map(),
  headers: new Map(),
  commentSections: new Map(),
};

const NO_TEMPORAL = { temporal: { office: null } };

/** Moteur d'essai : un jour sans titre, sauf ceux qui échouent. */
function createEngine(failingDate?: string) {
  const day = (date: string) => {
    if (date === failingDate) throw new Error('essai');
    return {
      date: { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)), day: Number(date.slice(8)) },
      dayOfWeek: 3,
      season: { season: 'per-annum', period: 'after-pentecost' },
      office: {
        precedence: { rankLine: null },
        liturgicalClass: { classNumber: 4 },
        candidates: NO_TEMPORAL,
      },
      laudesCommemorations: [],
      color: null,
    } as unknown as LiturgicalDay;
  };
  const plan = () =>
    ({
      masses: [],
      shownMassNumber: null,
      day: { liturgicalClass: { classNumber: 4 }, candidates: NO_TEMPORAL },
    }) as unknown as MassPlan;
  return { day: vi.fn(day), plan };
}

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
afterEach(() => void vi.restoreAllMocks());

describe('calcul d’un mois', () => {
  test('tous les jours, dans l’ordre', async () => {
    const month = await loadCalendarMonth(createEngine(), DATA, '2027-02', { aborted: false });
    expect(month?.month).toBe('2027-02');
    expect(month?.days.map(({ date }) => date)).toEqual(
      Array.from({ length: 28 }, (_, index) => `2027-02-${String(index + 1).padStart(2, '0')}`),
    );
    expect(month?.days.every(({ view }) => view !== null)).toBe(true);
  });

  test('un jour en échec n’emporte pas les autres', async () => {
    const month = await loadCalendarMonth(createEngine('2026-12-08'), DATA, '2026-12', { aborted: false });
    expect(month?.days).toHaveLength(31);
    expect(month?.days.filter(({ view }) => view === null).map(({ date }) => date)).toEqual(['2026-12-08']);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  test('arrêt demandé avant : rien n’est calculé', async () => {
    const engine = createEngine();
    expect(await loadCalendarMonth(engine, DATA, '2026-12', { aborted: true })).toBeNull();
    expect(engine.day).not.toHaveBeenCalled();
  });

  test('arrêt demandé après le dernier jour : le mois n’est pas rendu', async () => {
    const signal = { aborted: false };
    const pending = loadCalendarMonth(createEngine(), DATA, '2026-12', signal);
    signal.aborted = true;
    expect(await pending).toBeNull();
  });
});

describe('lignes de la liste', () => {
  const dayOf = (date: string) => describeCalendarDay(createEngine(), DATA, date);

  test('chaque mois : son titre, puis ses jours', () => {
    const rows = listUpcomingRows('2026-12', [
      { month: '2026-12', days: [dayOf('2026-12-30'), dayOf('2026-12-31')] },
      { month: '2027-01', days: [dayOf('2027-01-01')] },
    ]);
    expect(rows.map(({ kind, key }) => `${kind} ${key}`)).toEqual([
      'month 2026-12',
      'day 2026-12-30',
      'day 2026-12-31',
      'month 2027-01',
      'day 2027-01-01',
    ]);
    expect(rows.map(readRowMonth)).toEqual(['2026-12', '2026-12', '2026-12', '2027-01', '2027-01']);
  });

  test('le premier titre paraît avant ses jours', () => {
    expect(listUpcomingRows('2027-05', [])).toEqual([{ kind: 'month', key: '2027-05', month: '2027-05' }]);
  });
});

test('à la fin d’un mois, le suivant se calcule aussi avant l’ouverture', () => {
  expect(countFirstMonths('2026-12-01')).toBe(1);
  expect(countFirstMonths('2026-12-19')).toBe(1);
  expect(countFirstMonths('2026-12-20')).toBe(2);
  expect(countFirstMonths('2026-12-31')).toBe(2);
  expect(countFirstMonths('2027-02-16')).toBe(1);
  expect(countFirstMonths('2027-02-17')).toBe(2);
});
