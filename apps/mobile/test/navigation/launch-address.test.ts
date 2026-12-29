// Adresse de lancement : la reprise ne prend la place que d'une ouverture par l'icône, jamais d'un lien.
import { expect, test } from 'vitest';
import { formatResumeAddress, isAppRoot } from '../../src/navigation/launch-address.ts';
import { readRosaryRequest } from '../../src/screens/rosary/rosary-request.ts';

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

test('l’adresse d’une messe porte son jour et son numéro ; celles de l’office et du chapelet, rien', () => {
  const mass = { kind: 'mass', date: '2026-12-25', massNumber: 2 } as const;
  expect(formatResumeAddress(mass)).toBe('/messe?date=2026-12-25&messe=2');
  expect(formatResumeAddress({ kind: 'office' })).toBe('/office');
  expect(formatResumeAddress({ kind: 'rosary', rosary: 'rosaire' })).toBe('/chapelet');
});

test('un autre chapelet a son adresse, que l’écran sait relire', () => {
  const address = formatResumeAddress({ kind: 'rosary', rosary: 'misericorde' });
  expect(address).toBe('/chapelet?chapelet=misericorde');
  const { chapelet } = Object.fromEntries(new URLSearchParams(address.split('?')[1]));
  expect(readRosaryRequest(undefined, undefined, undefined, chapelet)).toMatchObject({
    rosaryId: 'misericorde',
  });
});
