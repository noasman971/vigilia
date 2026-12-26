import { describe, expect, test } from 'vitest';
import { findDayMoment } from '../../../src/gravures/choose-gravure.ts';
import {
  hasAngelusText,
  isEvening,
  selectFirstPrayer,
  selectNightHour,
  writeHourAddress,
} from '../../../src/screens/today/day-moment.ts';

const DATE = '2026-12-26';
const NOW = { name: 'Sexte', address: writeHourAddress(DATE, 'sext') } as const;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

test('l’image suit l’heure : matin, midi, soir, nuit', () => {
  const moments = HOURS.map(findDayMoment);
  expect([4, 5, 10, 11, 16, 17, 20, 21].map((hour) => moments[hour])).toEqual([
    ...['nuit', 'matin', 'matin', 'midi', 'midi', 'soir', 'soir', 'nuit'],
  ]);
});

test('« Bonsoir » de 17 h à 5 h du matin', () => {
  expect(HOURS.filter((hour) => !isEvening(hour))).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
});

describe('le premier bouton', () => {
  const read = (hour: number) => selectFirstPrayer(hour, DATE, NOW);

  test('la prière du matin, puis l’heure du moment', () => {
    expect(read(7)).toEqual({ label: 'Prière du matin', address: '/priere/matin' });
    expect(read(12)).toEqual({ label: 'Sexte', address: NOW.address });
  });

  test('le soir, les Complies ; passé minuit, les Matines du nouveau jour', () => {
    expect(read(20)).toEqual({ label: 'Complies', address: writeHourAddress(DATE, 'compline') });
    expect(read(23).label).toBe('Complies');
    expect(read(1)).toEqual({ label: 'Matines', address: writeHourAddress(DATE, 'matins') });
    expect(selectNightHour(4)).toBe('matins');
    // En plein jour, elle n'est montrée nulle part ; ce sont encore les Complies du soir.
    expect(selectNightHour(9)).toBe('compline');
  });

  test('mène à la date de l’accueil, et à une heure que l’adresse sait dire', () => {
    expect(writeHourAddress(DATE, 'compline')).toEqual({
      pathname: '/office',
      params: { date: DATE, heure: 'complies' },
    });
  });
});

test('le Regina cæli au temps pascal seulement : l’app n’a pas le texte de l’Angélus', () => {
  // Pâques 2026 : 5 avril. Il cesse le samedi après la Pentecôte, 30 mai.
  const dates = ['2026-04-04', '2026-04-05', '2026-05-30', '2026-05-31', '2026-12-26'];
  expect(dates.map(hasAngelusText)).toEqual([false, true, true, false, false]);
});
