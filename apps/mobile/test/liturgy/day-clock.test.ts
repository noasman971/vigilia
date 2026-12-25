import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { countMillisecondsToNextDay, countMillisecondsToNextHour } from '../../src/liturgy/day-clock.ts';

const HOUR = 3_600_000;

const zone = process.env.TZ;
beforeEach(() => {
  process.env.TZ = 'Europe/Paris';
});
afterEach(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

describe('countMillisecondsToNextDay', () => {
  const landsOnNextDay = (now: Date) => {
    const later = new Date(now.getTime() + countMillisecondsToNextDay(now));
    return [later.getMonth() + 1, later.getDate(), later.getHours(), later.getMinutes()];
  };

  test('tombe juste après minuit, le jour suivant', () => {
    expect(landsOnNextDay(new Date(2026, 11, 23, 21, 40))).toEqual([12, 24, 0, 0]);
    expect(landsOnNextDay(new Date(2026, 11, 31, 23, 59, 59, 999))).toEqual([1, 1, 0, 0]);
    expect(landsOnNextDay(new Date(2026, 11, 24, 0, 0, 0, 0))).toEqual([12, 25, 0, 0]);
  });

  test('suit les jours de 23 et de 25 heures', () => {
    const spring = countMillisecondsToNextDay(new Date(2026, 2, 29));
    const autumn = countMillisecondsToNextDay(new Date(2026, 9, 25));
    expect(Math.floor(spring / HOUR)).toBe(23);
    expect(Math.floor(autumn / HOUR)).toBe(25);
    expect(landsOnNextDay(new Date(2026, 2, 29))).toEqual([3, 30, 0, 0]);
    expect(landsOnNextDay(new Date(2026, 9, 25))).toEqual([10, 26, 0, 0]);
  });
});

describe('countMillisecondsToNextHour', () => {
  const landsOnNextHour = (now: Date) => {
    const later = new Date(now.getTime() + countMillisecondsToNextHour(now));
    return [later.getDate(), later.getHours(), later.getMinutes()];
  };

  test('tombe juste après l’heure suivante, minuit compris', () => {
    expect(landsOnNextHour(new Date(2026, 11, 23, 18, 20))).toEqual([23, 19, 0]);
    expect(landsOnNextHour(new Date(2026, 11, 23, 19))).toEqual([23, 20, 0]);
    expect(landsOnNextHour(new Date(2026, 11, 23, 23, 59, 59, 999))).toEqual([24, 0, 0]);
  });

  test('la nuit où deux heures n’existent pas, l’attente reste d’une heure au plus', () => {
    const night = new Date(2026, 2, 29, 1, 30);
    expect(countMillisecondsToNextHour(night)).toBeLessThanOrEqual(HOUR);
    expect(landsOnNextHour(night)).toEqual([29, 3, 0]);
  });
});
