// Jours d'exemple aux titres de remplissage : aucun texte liturgique, aucune base.
import { describe, expect, it } from 'vitest';
import {
  formatLocalDate,
  getWeekday,
  listMonths,
  selectUpcomingFirstClass,
} from '../src/content/calendar-day.ts';
import {
  capitalize,
  describeClass,
  describeColor,
  describeDate,
  describeFullDate,
  describeLimits,
  describeMonth,
} from '../src/content/wording.ts';
import { makeDay } from './support.ts';

describe('jours du calendrier', () => {
  const days = [
    makeDay('2026-12-30'),
    makeDay('2026-12-31', { classNumber: 2 }),
    makeDay('2027-01-01'),
    makeDay('2027-01-02'),
  ];

  it('range les mois dans leur ordre', () => {
    expect(listMonths(days)).toEqual(['2026-12', '2027-01']);
  });

  it('connaît le jour de la semaine', () => {
    expect(getWeekday('2027-01-03')).toBe(0);
    expect(getWeekday('2028-02-29')).toBe(2);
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
  it('écrit la date, avec « 1ᵉʳ » pour le premier jour du mois', () => {
    expect(describeFullDate('2027-01-01')).toBe('vendredi 1ᵉʳ janvier 2027');
    expect(describeDate('2027-08-02')).toBe('lundi 2 août');
    expect(describeMonth('2026-12')).toBe('Décembre 2026');
    expect(capitalize('été')).toBe('Été');
  });

  it('écrit la classe et la couleur', () => {
    expect(describeClass(1)).toBe('première classe');
    expect(describeClass(4)).toBe('quatrième classe');
    expect(describeColor('white')).toBe('blanc');
  });

  it('dit les bornes du calendrier quand le jour n’y est pas', () => {
    expect(describeLimits([makeDay('2026-12-01'), makeDay('2027-12-31')])).toBe(
      'Ce calendrier va du mardi 1ᵉʳ décembre 2026 au vendredi 31 décembre 2027. Il doit être mis à jour pour afficher ce jour.',
    );
    expect(describeLimits([])).toBe('Ce calendrier est vide. Il doit être mis à jour.');
  });
});
