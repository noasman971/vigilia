// Heures de l'office : leurs noms, leurs adresses, celle du moment d'après le téléphone, et celle qui suit.
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import { expect, test } from 'vitest';
import {
  findHour,
  findHourOfMoment,
  findNextHour,
  formatHourAddress,
  nameHour,
  nameHourInLatin,
} from '../../../src/screens/office/hours.ts';

test('les huit heures ont leur nom français, dans l’ordre du jour', () => {
  expect(OFFICE_HOURS.map(nameHour)).toEqual([
    ...['Matines', 'Laudes', 'Prime', 'Tierce', 'Sexte', 'None', 'Vêpres', 'Complies'],
  ]);
});

test('leur titre latin est celui du bréviaire, dans le même ordre', () => {
  expect(OFFICE_HOURS.map(nameHourInLatin)).toEqual([
    ...['Ad Matutinum', 'Ad Laudes', 'Ad Primam', 'Ad Tertiam', 'Ad Sextam', 'Ad Nonam', 'Ad Vesperas'],
    'Ad Completorium',
  ]);
});

test('chaque heure s’ouvre par son adresse ; un autre mot n’en ouvre aucune', () => {
  expect(OFFICE_HOURS.map((hour) => findHour(formatHourAddress(hour)))).toEqual(OFFICE_HOURS);
  expect(['compline', 'Laudes', ''].map(findHour)).toEqual([null, null, null]);
});

// La table de docs/parcours-utilisateur.md, « Office ».
test.each([
  ['matins', 0, 5],
  ['lauds', 6, 6],
  ['prime', 7, 8],
  ['terce', 9, 11],
  ['sext', 12, 14],
  ['none', 15, 16],
  ['vespers', 17, 18],
  ['compline', 19, 23],
])('heure du moment : %s, de %i h à la fin de %i h', (hour, first, last) => {
  expect([first, last].map(findHourOfMoment)).toEqual([hour, hour]);
});

test('à toute heure du téléphone, une heure de l’office, et une seule', () => {
  const day = Array.from({ length: 24 }, (_, phoneHour) => findHourOfMoment(phoneHour));
  expect(new Set(day)).toEqual(new Set(OFFICE_HOURS));
  expect(day.toSorted((one, other) => OFFICE_HOURS.indexOf(one) - OFFICE_HOURS.indexOf(other))).toEqual(day);
});

test('chaque heure mène à la suivante ; après Complies, plus rien ce jour-là', () => {
  expect(OFFICE_HOURS.map(findNextHour)).toEqual([...OFFICE_HOURS.slice(1), null]);
});
