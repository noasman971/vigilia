// Script qui pose la couleur du jour avant l'affichage : exécuté ici avec une page et une horloge d'essai.
import { runInNewContext } from 'node:vm';
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { describe, expect, it } from 'vitest';
import { buildDayColorScript } from '../src/calendar/day-color.ts';
import type { CalendarDay } from '../src/calendar/calendar-day.ts';

const makeDay = (date: string, color: LiturgicalColor): CalendarDay => ({
  date,
  weekday: 0,
  title: 'Titulus exempli',
  classNumber: 1,
  color,
  permittedColor: null,
  hasOpenRubrics: false,
});
const DAYS = [
  makeDay('2027-02-27', 'violet'),
  makeDay('2027-02-28', 'white'),
  makeDay('2027-03-01', 'red'),
  makeDay('2027-03-02', 'green'),
  makeDay('2027-03-03', 'rose'),
  makeDay('2027-03-04', 'black'),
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
