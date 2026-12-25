// Heure de la montre : changements d'heure, jours rares, heures silencieuses.
import { describe, expect, test } from 'vitest';
import { addDays } from '../../src/liturgy/day-view.ts';
import {
  compareWallMoments,
  isInQuietHours,
  parseWallTime,
  readWallMoment,
  toInstant,
} from '../../src/reminders/wall-time.ts';
import { inTimeZone } from './time-zone.ts';

const HOUR = 3_600_000;
const at = (hour: number, minute = 0) => ({ hour, minute });

/** Moment que montre le téléphone à l'instant calculé. */
const ringsAt = (zone: string, date: string, hour: number, minute: number) =>
  inTimeZone(zone, () => readWallMoment(toInstant(date, at(hour, minute))));

/** Heures entre deux 7 h de suite, pour chaque jour de l'année qui n'en compte pas 24. */
function listUnusualDays(zone: string, year: number): Record<string, number> {
  return inTimeZone(zone, () => {
    const unusual: Record<string, number> = {};
    for (let date = `${year}-01-01`; date < `${year + 1}-01-01`; date = addDays(date, 1)) {
      const eve = toInstant(addDays(date, -1), at(7));
      const hours = (toInstant(date, at(7)).getTime() - eve.getTime()) / HOUR;
      if (hours !== 24) unusual[date] = hours;
    }
    return unusual;
  });
}

describe('toInstant', () => {
  test.each([
    ['Europe/Paris', { '2027-03-28': 23, '2027-10-31': 25 }],
    ['America/New_York', { '2027-03-14': 23, '2027-11-07': 25 }],
    ['Australia/Lord_Howe', { '2027-04-04': 24.5, '2027-10-03': 23.5 }],
    ['Asia/Tokyo', {}],
  ])('%s : 7 h reste 7 h toute l’année, même quand un jour n’a pas 24 heures', (zone, unusualDays) => {
    expect(listUnusualDays(zone, 2027)).toEqual(unusualDays);
    for (let date = '2027-01-01'; date < '2028-01-01'; date = addDays(date, 1)) {
      expect(ringsAt(zone, date, 7, 0)).toEqual({ date, time: at(7) });
    }
  });

  test.each([
    ['Europe/Paris', '2027-03-28', at(2, 30), at(3, 30)],
    ['America/New_York', '2027-03-14', at(2, 30), at(3, 30)],
    ['Australia/Lord_Howe', '2027-10-03', at(2, 15), at(2, 45)],
    ['Asia/Tokyo', '2027-03-28', at(2, 30), at(2, 30)],
  ])('%s, le %s : une heure qui n’existe pas est repoussée d’autant', (zone, date, asked, heard) => {
    expect(ringsAt(zone, date, asked.hour, asked.minute)).toEqual({ date, time: heard });
  });

  test.each([
    ['Europe/Paris', '2027-10-31', at(2, 30), 1],
    ['America/New_York', '2027-11-07', at(1, 30), 1],
    ['Australia/Lord_Howe', '2027-04-04', at(1, 45), 0.5],
  ])('%s, le %s : une heure qui existe deux fois donne la première', (zone, date, time, shift) => {
    inTimeZone(zone, () => {
      const first = toInstant(date, time);
      const second = new Date(first.getTime() + shift * HOUR);
      expect(readWallMoment(first)).toEqual({ date, time });
      expect(readWallMoment(second)).toEqual({ date, time });
    });
  });

  test('la montre revenue en arrière annonce encore une heure dont l’instant est passé', () => {
    inTimeZone('Europe/Paris', () => {
      const reminder = { date: '2027-10-31', time: at(2, 30) };
      const instant = toInstant(reminder.date, reminder.time);
      const secondQuarterPastTwo = new Date(instant.getTime() + 0.75 * HOUR);
      expect(readWallMoment(secondQuarterPastTwo)).toEqual({ date: '2027-10-31', time: at(2, 15) });
      expect(compareWallMoments(reminder, readWallMoment(secondQuarterPastTwo))).toBeGreaterThan(0);
      expect(instant.getTime()).toBeLessThan(secondQuarterPastTwo.getTime());
    });
  });

  test('29 février : gardé une année bissextile, refusé une année commune', () => {
    expect(ringsAt('Europe/Paris', '2028-02-29', 7, 0)).toEqual({ date: '2028-02-29', time: at(7) });
    expect(() => toInstant('2027-02-29', at(7))).toThrow(RangeError);
  });
});

describe('readWallMoment', () => {
  test('31 décembre, à la dernière minute : encore ce jour-là', () => {
    inTimeZone('Europe/Paris', () => {
      expect(readWallMoment(new Date(2026, 11, 31, 23, 59, 59, 999))).toEqual({
        date: '2026-12-31',
        time: at(23, 59),
      });
      expect(readWallMoment(new Date(2027, 0, 1))).toEqual({ date: '2027-01-01', time: at(0) });
    });
  });
});

describe('compareWallMoments', () => {
  test('range par jour, puis par heure, puis par minute', () => {
    const inOrder = [
      { date: '2026-12-31', time: at(23, 59) },
      { date: '2027-01-01', time: at(0) },
      { date: '2027-01-01', time: at(9, 30) },
      { date: '2027-01-01', time: at(10, 5) },
    ];
    for (const [index, moment] of inOrder.entries()) {
      expect(inOrder.map((other) => Math.sign(compareWallMoments(moment, other)))).toEqual(
        inOrder.map((_, other) => Math.sign(index - other)),
      );
    }
  });
});

describe('isInQuietHours', () => {
  const night = { from: at(22), to: at(6, 30) };
  const nap = { from: at(13), to: at(14) };

  test('passe minuit : début compris, fin exclue', () => {
    expect(isInQuietHours(at(21, 59), night)).toBe(false);
    for (const time of [at(22), at(23, 59), at(0), at(6, 29)]) expect(isInQuietHours(time, night)).toBe(true);
    expect(isInQuietHours(at(6, 30), night)).toBe(false);
    expect(isInQuietHours(at(12), night)).toBe(false);
  });

  test('dans la journée : début compris, fin exclue', () => {
    expect(isInQuietHours(at(12, 59), nap)).toBe(false);
    expect(isInQuietHours(at(13), nap)).toBe(true);
    expect(isInQuietHours(at(13, 59), nap)).toBe(true);
    expect(isInQuietHours(at(14), nap)).toBe(false);
  });

  test('sans plage, ou avec deux heures égales, rien n’est silencieux', () => {
    expect(isInQuietHours(at(3), null)).toBe(false);
    expect(isInQuietHours(at(3), { from: at(3), to: at(3) })).toBe(false);
  });
});

describe('parseWallTime', () => {
  test('garde les heures d’une montre, et elles seules', () => {
    expect(parseWallTime({ hour: 0, minute: 0, second: 12 })).toEqual(at(0));
    expect(parseWallTime(at(23, 59))).toEqual(at(23, 59));
    const refused = [at(24), at(-1), at(7, 60), at(7, -1), at(7.5), { hour: '7', minute: 0 }, { hour: 7 }];
    for (const stored of [...refused, null, undefined, '07:00', [7, 0], at(Number.NaN)]) {
      expect(parseWallTime(stored)).toBeNull();
    }
  });
});
