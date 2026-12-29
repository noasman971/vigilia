import { expect, test } from 'vitest';
import { findDayMoment } from '../../../src/gravures/choose-gravure.ts';
import {
  hasReginaTile,
  isEvening,
  selectAngelus,
  selectFirstPrayer,
  selectNightHour,
  writeHourAddress,
  type AngelusName,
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

test('le premier bouton : la prière du matin, l’angélus à midi, la prière du soir et de la nuit', () => {
  const read = (hour: number, angelus: AngelusName | null = 'Angélus') =>
    selectFirstPrayer(hour, NOW, angelus);
  const goToMoment = (id: string) => ({ pathname: '/moment/[id]', params: { id } });
  expect(read(7)).toEqual({ label: 'Prière du matin', address: goToMoment('matin') });
  expect(read(12)).toEqual({ label: 'L’angélus', address: '/angelus' });
  expect(read(12, 'Regina cæli')).toEqual({ label: 'Regina cæli', address: '/angelus' });
  for (const hour of [20, 23, 1]) {
    expect(read(hour)).toEqual({ label: 'Prière du soir', address: goToMoment('soir') });
  }
  // Sans le texte de l'angélus, l'heure de l'office du moment.
  expect(read(12, null)).toEqual({ label: 'Sexte', address: NOW.address });
});

test('l’heure qui finit la journée : les Complies ; passé minuit, les Matines du nouveau jour', () => {
  expect([20, 23, 1, 4].map(selectNightHour)).toEqual(['compline', 'compline', 'matins', 'matins']);
  // En plein jour, elle n'est montrée nulle part ; ce sont encore les Complies du soir.
  expect(selectNightHour(9)).toBe('compline');
  expect(writeHourAddress(DATE, 'compline')).toEqual({
    pathname: '/office',
    params: { date: DATE, heure: 'complies' },
  });
  // Une heure du Petit Office se rouvre dans son livre.
  expect(writeHourAddress(DATE, 'compline', 'little-office').params).toEqual({
    ...{ date: DATE, heure: 'complies', livre: 'vierge' },
  });
});

test('au temps pascal, le Regina cæli, que l’app ait ou non le texte de l’Angélus', () => {
  // Pâques 2026 : 5 avril. Il cesse le samedi après la Pentecôte, 30 mai.
  const dates = ['2026-04-04', '2026-04-05', '2026-05-30', '2026-05-31', '2026-12-26'];
  const [regina, angelus] = ['Regina cæli', 'Angélus'];
  expect(dates.map((date) => selectAngelus(date, true))).toEqual([angelus, regina, regina, angelus, angelus]);
  expect(dates.map((date) => selectAngelus(date, false))).toEqual([null, regina, regina, null, null]);
});

test('la tuile du Regina cæli : à midi, le premier bouton y mène déjà', () => {
  expect(HOURS.filter((hour) => !hasReginaTile('Regina cæli', hour))).toEqual([11, 12, 13, 14, 15, 16]);
  expect(HOURS.some((hour) => hasReginaTile('Angélus', hour) || hasReginaTile(null, hour))).toBe(false);
});
