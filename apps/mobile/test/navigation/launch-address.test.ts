// Adresse de lancement : la reprise ne prend la place que d'une ouverture par l'icône, jamais d'un lien.
import { expect, test } from 'vitest';
import { formatMassAddress, isAppRoot } from '../../src/navigation/launch-address.ts';

test.each([
  '',
  '/',
  'vigilia://',
  'vigilia:///',
  'exp://192.168.1.2:8090',
  'exp://192.168.1.2:8090/--/',
  '/?a=1',
])('ouverture par l’icône : « %s »', (address) => expect(isAppRoot(address)).toBe(true));

test.each([
  '/messe',
  'vigilia://messe?date=2026-12-25',
  'vigilia:///calendrier',
  'exp://192.168.1.2:8090/--/messe',
  'https://exemple.org/',
])('un lien : « %s »', (address) => expect(isAppRoot(address)).toBe(false));

test('l’adresse d’une messe porte son jour et son numéro', () => {
  expect(formatMassAddress({ date: '2026-12-25', massNumber: 2 })).toBe('/messe?date=2026-12-25&messe=2');
});
