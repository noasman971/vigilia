// Mots du chapelet : chaque série et chaque mystère a son nom.
import { expect, test } from 'vitest';
import { DECADES, MYSTERY_SERIES } from '../../../src/devotions/rosary-steps.ts';
import { nameMystery, SERIES_CHOICES, SERIES_NAMES } from '../../../src/screens/rosary/rosary-words.ts';

test('quatre séries, dans l’ordre des choix', () => {
  expect(SERIES_CHOICES.map(({ label }) => label)).toEqual(['Joyeux', 'Douloureux', 'Glorieux', 'Lumineux']);
  expect(MYSTERY_SERIES.map((series) => SERIES_NAMES[series])).toEqual([
    ...['Mystères joyeux', 'Mystères douloureux', 'Mystères glorieux', 'Mystères lumineux'],
  ]);
});

test('vingt mystères, vingt noms différents', () => {
  const names = MYSTERY_SERIES.flatMap((series) => DECADES.map((decade) => nameMystery(series, decade)));
  expect(new Set(names).size).toBe(20);
  expect(nameMystery('sorrowful', 2)).toBe('La Flagellation');
});
