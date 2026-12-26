import { expect, test, vi } from 'vitest';
import {
  describeFeastDelay,
  findGreatFeast,
  listDaysAhead,
} from '../../../src/screens/discover/coming-feasts.ts';
import { describeSeason } from '../../../src/screens/discover/season-page.ts';

test('commence demain', () => {
  const dates = listDaysAhead('2026-12-26');
  expect(dates.slice(0, 7)).toEqual([
    ...['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'],
  ]);
});

test('dit dans combien de jours, et la date au-delà d’une semaine', () => {
  expect(describeFeastDelay('2026-12-27', '2026-12-26')).toBe('Demain');
  expect(describeFeastDelay('2027-01-01', '2026-12-26')).toBe('Vendredi, dans 6 jours');
  expect(describeFeastDelay('2027-01-06', '2026-12-26')).toBe('Mercredi 6 janvier, dans 11 jours');
  // Le passage à l'heure d'été ne compte pas pour un jour de moins.
  expect(describeFeastDelay('2027-03-29', '2027-03-26')).toBe('Lundi, dans 3 jours');
});

test('un jour qui ne se calcule pas ne vide pas la liste', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const engine = {
    day: () => {
      throw new Error('panne');
    },
  };
  expect(findGreatFeast(engine, '2027-01-06')).toBeNull();
  // Le journal du téléphone ne dit pas quel jour on prie.
  expect(JSON.stringify(warn.mock.calls)).not.toContain('2027');
  warn.mockRestore();
});

test('nomme le temps liturgique', () => {
  const dates = ['2026-12-20', '2026-12-26', '2027-02-10', '2027-03-28', '2027-08-15'];
  expect(dates.map((date) => describeSeason(date).title)).toEqual([
    ...['L’Avent', 'Le temps de Noël', 'Le Carême', 'Le temps pascal', 'Le temps après la Pentecôte'],
  ]);
});
