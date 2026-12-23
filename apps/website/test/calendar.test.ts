// Jours d'exemple aux titres de remplissage : aucun texte liturgique, aucune base.
import { describe, expect, it } from 'vitest';
import {
  formatLocalDate,
  groupByMonth,
  selectUpcomingFirstClass,
  type CalendarDay,
} from '../src/calendar/calendar-day.ts';
import {
  capitalize,
  describeClass,
  describeColor,
  describeFullDate,
  describeFullDateAsTitle,
  describeLimits,
  describeMonth,
  toPlainText,
} from '../src/calendar/wording.ts';

const EXAMPLE: CalendarDay = {
  date: '2027-01-01',
  weekday: 5,
  title: 'Titulus exempli',
  classNumber: 1,
  color: 'white',
  permittedColor: null,
  hasOpenRubrics: false,
};
const makeDay = (date: string, change: Partial<CalendarDay> = {}): CalendarDay => ({
  ...EXAMPLE,
  date,
  ...change,
});

describe('jours du calendrier', () => {
  const days = [
    makeDay('2026-12-30'),
    makeDay('2026-12-31', { classNumber: 2 }),
    makeDay('2027-01-01'),
    makeDay('2027-01-02'),
  ];

  it('range les jours par mois, dans leur ordre', () => {
    expect(groupByMonth(days).map((month) => [month.key, month.days.length])).toEqual([
      ['2026-12', 2],
      ['2027-01', 2],
    ]);
  });

  it('donne les prochains jours de première classe, sans celui d’aujourd’hui', () => {
    const select = (today: string, count: number) =>
      selectUpcomingFirstClass(days, today, count).map((day) => day.date);
    expect(select('2026-12-30', 5)).toEqual(['2027-01-01', '2027-01-02']);
    expect(select('2026-12-30', 1)).toEqual(['2027-01-01']);
    expect(select('2027-01-02', 5)).toEqual([]);
  });

  it('lit la date locale de l’appareil, pas celle du temps universel', () => {
    expect(formatLocalDate(new Date(2027, 0, 5, 0, 5))).toBe('2027-01-05');
    expect(formatLocalDate(new Date(2027, 0, 5, 23, 55))).toBe('2027-01-05');
  });
});

describe('mots français', () => {
  it('écrit la date, avec « 1er » pour le premier jour du mois', () => {
    expect(describeFullDate(EXAMPLE)).toEqual(['vendredi ', '1', { superscript: 'er' }, ' janvier', ' 2027']);
    expect(toPlainText(describeFullDate(makeDay('2027-08-02', { weekday: 1 })))).toBe('lundi 2 août 2027');
    expect(toPlainText(describeFullDateAsTitle(EXAMPLE))).toBe('Vendredi 1er janvier 2027');
    expect(describeMonth('2026-12')).toBe('Décembre 2026');
    expect(capitalize('été')).toBe('Été');
  });

  it('écrit la classe et la couleur', () => {
    expect(toPlainText(describeClass(1))).toBe('1re classe');
    expect(toPlainText(describeClass(4))).toBe('4e classe');
    expect(describeColor(EXAMPLE)).toBe('blanc');
    expect(describeColor(makeDay('2026-12-13', { color: 'violet', permittedColor: 'rose' }))).toBe(
      'violet ou rose',
    );
  });

  it('dit les bornes du calendrier quand le jour n’y est pas', () => {
    expect(describeLimits([makeDay('2026-12-01'), makeDay('2027-12-31')])).toBe(
      'Ce calendrier va du 1er décembre 2026 au 31 décembre 2027. Il doit être mis à jour pour afficher ce jour.',
    );
    expect(describeLimits([])).toBe('Ce calendrier est vide. Il doit être mis à jour.');
  });
});
