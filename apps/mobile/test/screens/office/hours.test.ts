// Heures de l'office : leurs noms, celles qui s'ouvrent, et celle du moment d'après le téléphone.
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import {
  AVAILABLE_HOURS,
  DEFAULT_HOUR,
  describeUnavailableHour,
  findAvailableHour,
  formatHourAddress,
  isAvailableHour,
  isHourNow,
  nameHour,
} from '../../../src/screens/office/hours.ts';

test('les huit heures ont leur nom français, dans l’ordre du jour', () => {
  expect(OFFICE_HOURS.map(nameHour)).toEqual([
    ...['Matines', 'Laudes', 'Prime', 'Tierce', 'Sexte', 'None', 'Vêpres', 'Complies'],
  ]);
});

test('l’onglet s’ouvre sur une heure disponible, et la liste suit l’ordre du jour', () => {
  expect(isAvailableHour(DEFAULT_HOUR)).toBe(true);
  expect(OFFICE_HOURS.filter(isAvailableHour)).toEqual(AVAILABLE_HOURS);
});

test('une adresse ne mène qu’à une heure qui s’ouvre', () => {
  for (const hour of OFFICE_HOURS) {
    expect(findAvailableHour(formatHourAddress(hour))).toBe(isAvailableHour(hour) ? hour : null);
  }
  expect(findAvailableHour('compline')).toBeNull();
  expect(findAvailableHour('')).toBeNull();
});

test('une heure à venir se dit sans date promise, accordée à son nom', () => {
  expect(describeUnavailableHour('vespers')).toBe('Les Vêpres ne sont pas encore disponibles dans l’app.');
  expect(describeUnavailableHour('prime')).toBe('Prime n’est pas encore disponible dans l’app.');
});

describe('« maintenant »', () => {
  test('Complies, de dix-neuf heures à minuit', () => {
    expect([18, 19, 23].map((phoneHour) => isHourNow('compline', phoneHour))).toEqual([false, true, true]);
  });

  test('passé minuit, celles du nouveau jour sont à venir', () => {
    expect([0, 2, 6].some((phoneHour) => isHourNow('compline', phoneHour))).toBe(false);
  });

  test('aucune autre heure ne se dit encore « maintenant »', () => {
    const others = OFFICE_HOURS.filter((hour) => hour !== 'compline');
    expect(others.some((hour) => isHourNow(hour, 20))).toBe(false);
  });
});
