import { expect, test, vi } from 'vitest';
import { findGreatFeast, listDaysAhead } from '../../../src/screens/discover/coming-feasts.ts';
import { GRAVURE_RATIOS } from '../../../src/gravures/gravure-names.ts';
import { placeInFrame } from '../../../src/gravures/place-in-frame.ts';
import { describeSeason } from '../../../src/screens/discover/season-page.ts';

test('commence demain', () => {
  const dates = listDaysAhead('2026-12-26');
  expect(dates.slice(0, 7)).toEqual([
    ...['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'],
  ]);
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

test('à Noël, le cadre garde la crèche entière et les deux visages', () => {
  const { gravure, focus } = describeSeason('2026-12-28');
  expect(gravure).toBe('f-noel');
  // Hauteurs relevées sur la gravure, en part de l'image : haut des auréoles, bas de la mangeoire.
  const crib = { top: 98 / 536, bottom: 450 / 536 };
  // Tuile de Découvrir, puis page du temps liturgique.
  for (const frameRatio of [358 / 186, 390 / 236]) {
    const { top, height } = placeInFrame(GRAVURE_RATIOS[gravure], frameRatio, focus);
    const shown = 100 / parseFloat(height);
    const from = -parseFloat(top) / parseFloat(height);
    expect(from).toBeLessThanOrEqual(crib.top);
    expect(from + shown).toBeGreaterThanOrEqual(crib.bottom);
  }
});
