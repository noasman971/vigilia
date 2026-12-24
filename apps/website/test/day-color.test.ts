// Script qui pose la couleur du jour avant l'affichage : exécuté ici avec une page et une horloge d'essai.
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { buildDayColorScript } from '../src/content/day-color.ts';
import type { CalendarDay } from '../src/content/calendar-day.ts';
import { makeDay } from './support.ts';

const DAYS = [
  makeDay('2027-02-27', { color: 'violet' }),
  makeDay('2027-02-28', { color: 'white' }),
  makeDay('2027-03-01', { color: 'red' }),
  makeDay('2027-03-02', { color: 'green' }),
  makeDay('2027-03-03', { color: 'rose' }),
  makeDay('2027-03-04', { color: 'black' }),
];

function runScript(clock: Date, hash = '', days: readonly CalendarDay[] = DAYS): string | undefined {
  const dataset: { day?: string } = {};
  class FixedDate extends Date {
    constructor() {
      super(clock);
    }
  }
  runInNewContext(buildDayColorScript(days), {
    Date: FixedDate,
    document: { documentElement: { dataset } },
    location: { hash },
  });
  return dataset.day;
}

describe('couleur du jour, avant l’affichage', () => {
  it('suit la date locale de l’appareil, du début à la fin du jour', () => {
    expect(DAYS.map((_, index) => runScript(new Date(2027, 1, 27 + index, 0, 5)))).toEqual(
      DAYS.map(({ color }) => color),
    );
    expect(runScript(new Date(2027, 1, 28, 23, 55))).toBe('white');
  });

  it('suit le jour de l’adresse, s’il est dans le calendrier', () => {
    const today = new Date(2027, 1, 27, 12);
    expect(runScript(today, '#j2027-03-04')).toBe('black');
    expect(runScript(today, '#j2031-01-01')).toBe('violet');
    expect(runScript(today, '#rubriques')).toBe('violet');
  });

  it('ne pose rien hors du calendrier', () => {
    expect(runScript(new Date(2027, 1, 26, 12))).toBeUndefined();
    expect(runScript(new Date(2027, 2, 5, 12))).toBeUndefined();
    expect(runScript(new Date(2027, 1, 27, 12), '', [])).toBeUndefined();
  });
});
