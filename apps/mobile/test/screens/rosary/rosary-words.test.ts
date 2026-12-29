// Mots du chapelet : chaque série et chaque mystère a son nom.
import { expect, test } from 'vitest';
import { DECADES, MYSTERY_SERIES } from '../../../src/devotions/rosary-steps.ts';
import { listSeriesChoices, nameMystery, SERIES_NAMES } from '../../../src/screens/rosary/rosary-words.ts';

test('trois séries à choisir ; la quatrième, seulement si le réglage la demande', () => {
  const listLabels = (showsLuminous: boolean) => listSeriesChoices(showsLuminous).map(({ label }) => label);
  expect(listLabels(false)).toEqual(['Joyeux', 'Douloureux', 'Glorieux']);
  expect(listLabels(true)).toEqual(['Joyeux', 'Douloureux', 'Glorieux', 'Lumineux']);
});

test('chaque série a son nom', () => {
  expect(MYSTERY_SERIES.map((series) => SERIES_NAMES[series])).toEqual([
    ...['Mystères joyeux', 'Mystères douloureux', 'Mystères glorieux', 'Mystères lumineux'],
  ]);
});

test('vingt mystères, vingt noms différents', () => {
  const names = MYSTERY_SERIES.flatMap((series) => DECADES.map((decade) => nameMystery(series, decade)));
  expect(new Set(names).size).toBe(20);
  expect(nameMystery('sorrowful', 2)).toBe('La Flagellation');
});
